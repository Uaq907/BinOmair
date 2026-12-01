import { NextResponse } from "next/server";
import { getSession, canEditFamily } from "@/lib/auth";
import { findSimilarPersons } from "@/lib/person-similar";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !canEditFamily(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const url = new URL(req.url);
  const firstName = url.searchParams.get("firstName") ?? "";
  const fatherId = url.searchParams.get("fatherId");
  const excludeId = url.searchParams.get("excludeId") ?? undefined;

  const candidates = await findSimilarPersons(firstName, {
    fatherId: fatherId === "null" ? null : fatherId || undefined,
    excludeId,
  });

  return NextResponse.json({ candidates });
}