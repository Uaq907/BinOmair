export type DbPersonRow = {
  id: string;
  firstName: string;
  fatherId: string | null;
  motherId: string | null;
  gender: string;
  isTreeRoot: boolean;
  treeDisplayName: string | null;
  isDeceased: boolean;
  phone: string | null;
  photoUrl: string | null;
  notes: string | null;
  fatherNameText: string | null;
  siblingOrder?: number;
};

export function buildPathForPerson(
  person: DbPersonRow,
  byId: Map<string, DbPersonRow>,
): { path: string[]; pathKey: string } {
  const path: string[] = [];
  let cur: DbPersonRow | undefined = person;
  const seen = new Set<string>();
  while (cur) {
    if (seen.has(cur.id)) break;
    seen.add(cur.id);
    const seg =
      cur.isTreeRoot && cur.treeDisplayName
        ? cur.treeDisplayName
        : cur.firstName;
    path.unshift(seg);
    cur = cur.fatherId ? byId.get(cur.fatherId) : undefined;
  }
  return { path, pathKey: path.join(" > ") };
}

export function indexDbByPath(people: DbPersonRow[]) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const byPath = new Map<string, DbPersonRow[]>();
  for (const p of people) {
    const { pathKey } = buildPathForPerson(p, byId);
    const list = byPath.get(pathKey) ?? [];
    list.push(p);
    byPath.set(pathKey, list);
  }
  return { byId, byPath };
}