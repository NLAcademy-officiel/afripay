import { NextResponse } from "next/server";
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
  const { timingSafeEqual } = require("node:crypto") as typeof import("node:crypto");
  return timingSafeEqual(a, b) && process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
}

async function ensureSchema(sql: ReturnType<typeof neon>) {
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
             amount::text, total_fee::text, recipient_amount::text, payment_status, payout_status, created_at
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
      rate?: number; source?: string;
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

    return NextResponse.json({ ok: false, error: "UNKNOWN_ACTION" }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "DATABASE_OR_REQUEST_ERROR" }, { status: 503 });
  }
}
