import { prisma } from "@/lib/prisma";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";

export type SimilarPerson = {
  id: string;
  firstName: string;
  gender: string;
  fatherId: string | null;
  pathLabel: string;
};

export async function findSimilarPersons(
  firstName: string,
  opts?: { fatherId?: string | null; excludeId?: string; limit?: number },
): Promise<SimilarPerson[]> {
  const trimmed = firstName.trim();
  if (!trimmed) return [];

  const rows = await prisma.person.findMany({
    where: {
      firstName: { equals: trimmed, mode: "insensitive" },
      ...(opts?.fatherId !== undefined ? { fatherId: opts.fatherId } : {}),
      ...(opts?.excludeId ? { NOT: { id: opts.excludeId } } : {}),
    },
    select: {
      id: true,
      firstName: true,
      gender: true,
      fatherId: true,
      motherId: true,
      isTreeRoot: true,
      treeDisplayName: true,
      isDeceased: true,
      phone: true,
      photoUrl: true,
      notes: true,
      fatherNameText: true,
    },
    take: opts?.limit ?? 20,
  });

  const all = await prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      fatherId: true,
      motherId: true,
      gender: true,
      isTreeRoot: true,
      treeDisplayName: true,
      isDeceased: true,
      phone: true,
      photoUrl: true,
      notes: true,
      fatherNameText: true,
    },
  });
  const byId = new Map(all.map((p) => [p.id, p as DbPersonRow]));

  return rows.map((p) => ({
    id: p.id,
    firstName: p.firstName,
    gender: p.gender,
    fatherId: p.fatherId,
    pathLabel: buildPathForPerson(p as DbPersonRow, byId).pathKey,
  }));
}