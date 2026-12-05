import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Deliberately fail closed until SasPay's merchant-specific webhook contract,
 * signature format, and persistence layer are configured and tested.
 * Never mark a transfer as paid based only on an unverified callback body.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      code: "SASPAY_WEBHOOK_NOT_CONFIGURED",
      message: "Webhook endpoint exists, but callback verification and transaction persistence are not configured.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  return NextResponse.json(
    { service: "AfriPay SasPay webhook", status: "not_configured" },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
