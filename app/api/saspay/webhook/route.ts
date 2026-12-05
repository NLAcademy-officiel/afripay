import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Public health check used by payment providers when validating a webhook URL.
 * This does not authenticate or accept payment notifications.
 */
export async function GET() {
  return NextResponse.json(
    {
      service: "AfriPay SasPay webhook",
      status: "reachable",
      accepts: ["POST"],
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Keep payment callbacks fail-closed until the exact merchant webhook
 * signature contract and durable transaction store are implemented.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      code: "SASPAY_WEBHOOK_NOT_CONFIGURED",
      message: "Webhook URL is reachable, but payment callback verification is not configured yet.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
