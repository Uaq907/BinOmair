import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth";
import { canManageAll, canModerate } from "@/lib/auth";

async function descendantIds(rootId: string): Promise<Set<string>> {
  const people = await prisma.person.findMany({
    select: { id: true, fatherId: true },
  });
  const byFather = new Map<string, string[]>();
  for (const p of people) {
    if (!p.fatherId) continue;
    const list = byFather.get(p.fatherId) ?? [];
    list.push(p.id);
    byFather.set(p.fatherId, list);
  }
  const set = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const id = queue.pop()!;
    for (const child of byFather.get(id) ?? []) {
      if (!set.has(child)) {
        set.add(child);
        queue.push(child);
      }
    }
  }
  return set;
}

async function spouseIds(personId: string): Promise<string[]> {
  const marriages = await prisma.marriage.findMany({
    where: { OR: [{ husbandId: personId }, { wifeId: personId }] },
    select: { husbandId: true, wifeId: true },
  });
  return marriages.map((m) => (m.husbandId === personId ? m.wifeId : m.husbandId));
}

export async function getFamilyScope(personId: string): Promise<Set<string>> {
  const scope = await descendantIds(personId);
  for (const spouseId of await spouseIds(personId)) {
    scope.add(spouseId);
  }
  scope.add(personId);
  return scope;
}

export async function canEditPerson(
  session: SessionUser,
  personId: string,
): Promise<boolean> {
  if (canManageAll(session.role) || canModerate(session.role)) return true;
  if (session.role !== "FAMILY_MEMBER" || !session.personId) return false;
  const scope = await getFamilyScope(session.personId);
  return scope.has(personId);
}

export async function canCreateUnderParent(
  session: SessionUser,
  fatherId: string | null | undefined,
  motherId: string | null | undefined,
): Promise<boolean> {
  if (canManageAll(session.role) || canModerate(session.role)) return true;
  if (session.role !== "FAMILY_MEMBER" || !session.personId) return false;
  const scope = await getFamilyScope(session.personId);
  if (fatherId && scope.has(fatherId)) return true;
  if (motherId && scope.has(motherId)) return true;
  return fatherId === session.personId || motherId === session.personId;
}