import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";

export function formatArabicPatronymic(path: string[]): string {
  if (!path.length) return "";
  const leaf = path[path.length - 1]!;
  let name = leaf;
  for (let i = path.length - 2; i >= 0; i--) {
    const seg = path[i]!;
    if (seg.includes("بن عمير")) name += " آل علي";
    else name += ` بن ${seg}`;
  }
  return name;
}

export function buildProposedPathKey(
  fatherId: string | null,
  firstName: string,
  byId: Map<string, DbPersonRow>,
): string | null {
  const trimmed = firstName.trim();
  if (!trimmed) return null;
  if (!fatherId) return trimmed;
  const father = byId.get(fatherId);
  if (!father) return null;
  const { path } = buildPathForPerson(father, byId);
  return [...path, trimmed].join(" > ");
}

export function buildLineageForPerson(
  person: DbPersonRow,
  byId: Map<string, DbPersonRow>,
): { path: string[]; pathKey: string; fullName: string } {
  const { path, pathKey } = buildPathForPerson(person, byId);
  return { path, pathKey, fullName: formatArabicPatronymic(path) };
}