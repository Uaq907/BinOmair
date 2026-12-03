import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Readiness: verifies PostgreSQL. Railway healthcheck stays on /api/health (liveness).
 */
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const personCount = await prisma.person.count();
    return NextResponse.json(
      {
        ok: true,
        db: true,
        persons: personCount,
        latencyMs: Date.now() - started,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "db_unreachable";
    return NextResponse.json(
      {
        ok: false,
        db: false,
        error: message,
        latencyMs: Date.now() - started,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}