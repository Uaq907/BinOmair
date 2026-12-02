import { prisma } from "@/lib/prisma";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";
import { buildProposedPathKey } from "@/lib/person-lineage";

export type SimilarPerson = {
  id: string;
  firstName: string;
  gender: string;
  fatherId: string | null;
  pathLabel: string;
  /** تطابق كامل لتسلسل النسب */
  fullLineageMatch: boolean;
};

const personSelect = {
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
} as const;

/**
 * يعيد أشخاصاً فقط عند تطابق تسلسل النسب بالكامل مع المسار المقترح (اسم + أب + أجداد حتى الجذر).
 * لا يُحجب الإنشاء بسبب تشابه الاسم الأول وحده أو أب مشترك فقط.
 */
export async function findSimilarPersons(
  firstName: string,
  opts?: { fatherId?: string | null; excludeId?: string; limit?: number },
): Promise<SimilarPerson[]> {
  const trimmed = firstName.trim();
  if (!trimmed) return [];

  const fatherId = opts?.fatherId;
  if (fatherId === undefined || fatherId === null) {
    return [];
  }

  const all = await prisma.person.findMany({ select: personSelect });
  const byId = new Map(all.map((p) => [p.id, p as DbPersonRow]));

  const proposedKey = buildProposedPathKey(fatherId, trimmed, byId);
  if (!proposedKey) return [];

  const out: SimilarPerson[] = [];
  for (const p of all) {
    if (opts?.excludeId && p.id === opts.excludeId) continue;
    const row = p as DbPersonRow;
    const { pathKey } = buildPathForPerson(row, byId);
    if (pathKey !== proposedKey) continue;
    out.push({
      id: p.id,
      firstName: p.firstName,
      gender: p.gender,
      fatherId: p.fatherId,
      pathLabel: pathKey,
      fullLineageMatch: true,
    });
    if (out.length >= (opts?.limit ?? 10)) break;
  }

  return out;
}