import type { DbPersonRow } from "@/lib/person-paths";
import { buildLineageForPerson } from "@/lib/person-lineage";

export type PersonLookupRow = DbPersonRow & {
  emirate?: string | null;
  showFullNamePublic?: boolean;
  showFatherNamePublic?: boolean;
  showEmiratePublic?: boolean;
};

export function displayNameFor(
  row: PersonLookupRow,
  byId: Map<string, DbPersonRow>,
  publicOnly: boolean,
): string {
  const { fullName } = buildLineageForPerson(row, byId);
  if (!publicOnly) return fullName;
  if (row.showFullNamePublic !== false) return fullName;
  if (row.fatherNameText?.trim()) {
    const link = row.gender === "FEMALE" ? "بنت" : "بن";
    return `${row.firstName} ${link} ${row.fatherNameText.trim()}`;
  }
  const father = row.fatherId ? byId.get(row.fatherId) : undefined;
  if (father && row.showFatherNamePublic !== false) {
    const link = row.gender === "FEMALE" ? "بنت" : "بن";
    return `${row.firstName} ${link} ${father.firstName}`;
  }
  return row.firstName;
}

export function emirateFor(row: PersonLookupRow, publicOnly: boolean): string | null {
  const v = row.emirate?.trim();
  if (!v) return null;
  if (!publicOnly || row.showEmiratePublic) return v;
  return null;
}

export function siblingsOf(
  personId: string,
  fatherId: string | null,
  rows: PersonLookupRow[],
  fatherNameText?: string | null,
): PersonLookupRow[] {
  if (fatherId) {
    return rows.filter((p) => p.fatherId === fatherId && p.id !== personId);
  }
  const fnt = fatherNameText?.trim();
  if (!fnt) return [];
  return rows.filter(
    (p) => p.id !== personId && !p.fatherId && p.fatherNameText?.trim() === fnt,
  );
}