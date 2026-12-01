import { NextResponse } from "next/server";

/** Liveness probe for Railway — no DB, fast 200 while the Node server is up. */
export async function GET() {
  return NextResponse.json({ ok: true, service: "binomair" }, { status: 200 });
}