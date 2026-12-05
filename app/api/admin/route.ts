import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
}

function getSql(request: Request) {
  const configured = process.env.AFRIPAY_ADMIN_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!configured || !supplied || supplied.length !== configured.length) return null;
  // Constant-time comparison without exposing the configured token.
  const a = Buffer.from(configured);
  const b = Buffer.from(supplied);
  return timingSafeEqual(a, b) && process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
}

async function ensureSchema(sql: any) {
  await sql`
    CREATE TABLE IF NOT EXISTS afp_exchange_rates (
      id BIGSERIAL PRIMARY KEY,
      from_currency TEXT NOT NULL,
      to_currency TEXT NOT NULL,
      rate NUMERIC(24,10) NOT NULL CHECK (rate > 0),
      source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','approved','rejected')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ NULL
    )
  `;
  const defaults = [
    ["XOF", "XAF", 1, "Taux de référence confirmé par AfriPay"],
    ["XAF", "XOF", 1, "Taux de référence confirmé par AfriPay"],
    ["NGN", "XOF", 0.433, "Taux de référence confirmé par AfriPay"],
    ["XOF", "NGN", 1 / 0.433, "Inverse mathématique du taux NGN/XOF confirmé"],
    ["NGN", "XAF", 0.433, "Parité XOF/XAF appliquée au taux NGN/XOF"],
    ["XAF", "NGN", 1 / 0.433, "Inverse mathématique du taux NGN/XAF"],
  ] as const;
  for (const [from, to, rate, source] of defaults) {
    await sql`
      INSERT INTO afp_exchange_rates (from_currency, to_currency, rate, source, status, reviewed_at)
      SELECT ${from}, ${to}, ${rate}, ${source}, 'approved', NOW()
      WHERE NOT EXISTS (
        SELECT 1 FROM afp_exchange_rates
        WHERE from_currency = ${from} AND to_currency = ${to} AND status = 'approved'
      )
    `;
  }
  await sql`
    CREATE TABLE IF NOT EXISTS afp_transfers (
      id BIGSERIAL PRIMARY KEY,
      reference TEXT UNIQUE NOT NULL,
      sender_country TEXT NOT NULL,
      recipient_country TEXT NOT NULL,
      source_currency TEXT NOT NULL,
      destination_currency TEXT NOT NULL,
      amount NUMERIC(20,2) NOT NULL CHECK (amount >= 2800),
      commission NUMERIC(20,2) NOT NULL,
      service_fee NUMERIC(20,2) NOT NULL,
      total_fee NUMERIC(20,2) NOT NULL,
      exchange_rate NUMERIC(24,10),
      recipient_amount NUMERIC(20,2),
      beneficiary_phone TEXT NOT NULL,
      payout_network TEXT,
      payment_status TEXT NOT NULL DEFAULT 'pending',
      payout_status TEXT NOT NULL DEFAULT 'not_started',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS sender_email TEXT`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS conversion_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS payix_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS afri_service_fee NUMERIC(20,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS sender_name TEXT`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS payout_completed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE afp_transfers ADD COLUMN IF NOT EXISTS notification_status TEXT NOT NULL DEFAULT 'pending'`;
}

export async function GET(request: Request) {
  const sql = getSql(request);
  if (!sql) return unauthorized();
  try {
    await ensureSchema(sql);
    const rates = await sql`
      SELECT id, from_currency, to_currency, rate::text, source, status, created_at, reviewed_at
      FROM afp_exchange_rates ORDER BY created_at DESC LIMIT 100
    `;
    const transfers = await sql`
      SELECT id, reference, sender_country, recipient_country, source_currency, destination_currency,
             amount::text, commission::text, service_fee::text, conversion_fee::text, payix_fee::text, afri_service_fee::text, total_fee::text, recipient_amount::text, beneficiary_phone, payout_network,
             sender_email, sender_name, payment_status, payout_status, notification_status, created_at
      FROM afp_transfers ORDER BY created_at DESC LIMIT 100
    `;
    const events = await sql`
      SELECT event_id, event_type, processing_status, received_at
      FROM saspay_webhook_events ORDER BY received_at DESC LIMIT 50
    `.catch(() => []);
    return NextResponse.json({ ok: true, rates, transfers, events }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "DATABASE_UNAVAILABLE" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const sql = getSql(request);
  if (!sql) return unauthorized();
  try {
    const body = await request.json() as {
      action?: string; id?: number; fromCurrency?: string; toCurrency?: string;
      rate?: number; source?: string; status?: string; reference?: string;
    };
    await ensureSchema(sql);

    if (body.action === "propose_rate") {
      const from = String(body.fromCurrency || "").toUpperCase();
      const to = String(body.toCurrency || "").toUpperCase();
      const rate = Number(body.rate);
      const source = String(body.source || "").trim().slice(0, 160);
      if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || from === to || !Number.isFinite(rate) || rate <= 0 || !source) {
        return NextResponse.json({ ok: false, error: "INVALID_RATE_INPUT" }, { status: 400 });
      }
      const result = await sql`
        INSERT INTO afp_exchange_rates (from_currency, to_currency, rate, source, status)
        VALUES (${from}, ${to}, ${rate}, ${source}, 'proposed')
        RETURNING id
      `;
      return NextResponse.json({ ok: true, id: result[0].id });
    }

    if (body.action === "review_rate" && Number.isInteger(body.id) && ["approved", "rejected"].includes(String(body.status))) {
      const status = body.status as "approved" | "rejected";
      const result = await sql`
        UPDATE afp_exchange_rates SET status = ${status}, reviewed_at = NOW()
        WHERE id = ${body.id} AND status = 'proposed'
        RETURNING id
      `;
      if (!result.length) return NextResponse.json({ ok: false, error: "RATE_NOT_PENDING" }, { status: 409 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "confirm_payment" && typeof body.reference === "string") {
      const result = await sql`
        UPDATE afp_transfers SET payment_status = 'paid'
        WHERE reference = ${body.reference} AND payment_status = 'pending'
        RETURNING reference
      `;
      if (!result.length) return NextResponse.json({ok:false,error:"TRANSFER_NOT_PENDING"},{status:409});
      return NextResponse.json({ok:true});
    }

    if (body.action === "complete_payout" && typeof body.reference === "string") {
      const rows = await sql`
        UPDATE afp_transfers SET payout_status = 'completed', payout_completed_at = NOW()
        WHERE reference = ${body.reference} AND payment_status = 'paid' AND payout_status <> 'completed'
        RETURNING reference, sender_email, sender_name, recipient_amount::text, destination_currency, beneficiary_phone
      `;
      if (!rows.length) return NextResponse.json({ok:false,error:"PAYMENT_NOT_CONFIRMED_OR_ALREADY_COMPLETED"},{status:409});
      const transfer = rows[0];
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM;
      if (apiKey && from) {
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method:"POST",
            headers:{"Authorization":`Bearer ${apiKey}`,"Content-Type":"application/json","Idempotency-Key":`afripay-payout-${transfer.reference}`},
            body:JSON.stringify({
              from, to:[transfer.sender_email],
              subject:`Votre transfert AfriPay ${transfer.reference} est terminé`,
              text:`Bonjour ${transfer.sender_name || ""},\n\nVotre transfert ${transfer.reference} a été effectué. Le bénéficiaire doit recevoir ${transfer.recipient_amount} ${transfer.destination_currency} sur le numéro ${transfer.beneficiary_phone}.\n\nMerci d’avoir choisi AfriPay.`
            })
          });
          if (response.ok) await sql`UPDATE afp_transfers SET notification_status='sent' WHERE reference=${transfer.reference}`;
          else await sql`UPDATE afp_transfers SET notification_status='failed' WHERE reference=${transfer.reference}`;
        } catch {
          await sql`UPDATE afp_transfers SET notification_status='failed' WHERE reference=${transfer.reference}`;
        }
      }
      return NextResponse.json({ok:true,notification:apiKey && from ? "attempted" : "email_not_configured"});
    }

    return NextResponse.json({ ok: false, error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "DATABASE_OR_REQUEST_ERROR" }, { status: 503 });
  }
}
