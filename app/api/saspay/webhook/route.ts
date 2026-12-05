import { NextResponse } from "next/server";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 1_000_000;
const MAX_CLOCK_SKEW_SECONDS = 300;

function safeEqualHex(expected: string, received: string): boolean {
  const normalized = received.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(normalized, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET() {
  return NextResponse.json(
    { service: "AfriPay SasPay webhook", status: "reachable", methods: ["GET", "HEAD", "OPTIONS", "POST"] },
    { status: 200, headers: noStore },
  );
}

export async function HEAD() {
  return new Response(null, { status: 200, headers: noStore });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...noStore, Allow: "GET, HEAD, OPTIONS, POST" } });
}

export async function POST(request: Request) {
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  const databaseUrl = process.env.DATABASE_URL;

  if (!secret || !databaseUrl) {
    return NextResponse.json(
      { ok: false, code: "WEBHOOK_NOT_CONFIGURED" },
      { status: 503, headers: noStore },
    );
  }

  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, code: "PAYLOAD_TOO_LARGE" }, { status: 413, headers: noStore });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, code: "PAYLOAD_TOO_LARGE" }, { status: 413, headers: noStore });
  }

  const signature = request.headers.get("x-webhook-signature");
  const timestampHeader = request.headers.get("x-webhook-timestamp");
  const timestamp = Number(timestampHeader);

  if (!signature || !timestampHeader || !Number.isInteger(timestamp)) {
    return NextResponse.json({ ok: false, code: "MISSING_SIGNATURE_HEADERS" }, { status: 401, headers: noStore });
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > MAX_CLOCK_SKEW_SECONDS) {
    return NextResponse.json({ ok: false, code: "STALE_WEBHOOK" }, { status: 401, headers: noStore });
  }

  // Signed payload format: Unix timestamp + "." + exact raw request body.
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  if (!safeEqualHex(expected, signature)) {
    return NextResponse.json({ ok: false, code: "INVALID_SIGNATURE" }, { status: 401, headers: noStore });
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid payload");
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, code: "INVALID_JSON" }, { status: 400, headers: noStore });
  }

  const data = payload.data && typeof payload.data === "object"
    ? payload.data as Record<string, unknown>
    : undefined;
  const providerEventId = [data?.id, payload.event_id, payload.id].find(
    (value): value is string | number => typeof value === "string" || typeof value === "number",
  );
  // Stable fallback prevents identical callback bodies from being inserted repeatedly.
  const eventId = providerEventId === undefined
    ? createHash("sha256").update(rawBody).digest("hex")
    : String(providerEventId);

  try {
    const sql = neon(databaseUrl);
    await sql`
      CREATE TABLE IF NOT EXISTS saspay_webhook_events (
        event_id TEXT PRIMARY KEY,
        event_type TEXT NULL,
        payload JSONB NOT NULL,
        signature_verified BOOLEAN NOT NULL DEFAULT TRUE,
        processing_status TEXT NOT NULL DEFAULT 'pending',
        received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const eventType = typeof payload.event === "string"
      ? payload.event
      : typeof payload.type === "string" ? payload.type : null;

    const inserted = await sql`
      INSERT INTO saspay_webhook_events (event_id, event_type, payload)
      VALUES (${eventId}, ${eventType}, ${JSON.stringify(payload)}::jsonb)
      ON CONFLICT (event_id) DO NOTHING
      RETURNING event_id
    `;

    return NextResponse.json(
      { ok: true, received: true, duplicate: inserted.length === 0 },
      { status: 200, headers: noStore },
    );
  } catch {
    // Return non-2xx so the provider can retry; never acknowledge an event not persisted.
    return NextResponse.json({ ok: false, code: "EVENT_PERSISTENCE_FAILED" }, { status: 503, headers: noStore });
  }
}
