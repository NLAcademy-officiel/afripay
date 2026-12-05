import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/**
 * SasPay URL validation / health check.
 * This endpoint being reachable does NOT mean payment callbacks are enabled.
 */
export async function GET() {
  return NextResponse.json(
    {
      service: "AfriPay SasPay webhook",
      status: "reachable",
      methods: ["GET", "HEAD", "OPTIONS", "POST"],
    },
    { status: 200, headers: noStore },
  );
}

/** Some webhook registrars validate URLs with HEAD rather than GET. */
export async function HEAD() {
  return new Response(null, { status: 200, headers: noStore });
}

/** Allow a provider's CORS/preflight capability check without accepting a payment. */
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      ...noStore,
      Allow: "GET, HEAD, OPTIONS, POST",
    },
  });
}

/**
 * Fail closed until the exact SasPay signature contract is confirmed and
 * authenticated events can be durably persisted with idempotency.
 *
 * Never return 2xx for an unverified/unpersisted payment event: providers
 * may stop retrying after a successful acknowledgement.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      code: "SASPAY_WEBHOOK_NOT_READY",
      message:
        "Webhook URL is reachable, but secure callback verification and durable event storage are not enabled.",
    },
    { status: 503, headers: noStore },
  );
}
