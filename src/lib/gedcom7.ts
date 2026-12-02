/**
 * GEDCOM 7 — تصدير/استيراد أساسي (شجرة النسب عبر fatherId) دون مسح.
 */
import type { Gender } from "@prisma/client";
import { buildPathForPerson, type DbPersonRow } from "@/lib/person-paths";

export type GedcomPerson = {
  id: string;
  firstName: string;
  gender: Gender;
  fatherId: string | null;
  motherId: string | null;
  isDeceased: boolean;
  deathDate: string | null;
};

function gedcomRef(id: string) {
  return `@${id.replace(/[^a-zA-Z0-9]/g, "")}@`;
}

export function exportGedcom7(people: GedcomPerson[], byId: Map<string, DbPersonRow>): string {
  const lines: string[] = [
    "0 HEAD",
    "1 SOUR binomair",
    "2 VERS 1.0",
    "1 GEDC",
    "2 VERS 7.0",
    "2 FORM LINEAGE-LINKED",
    "1 CHAR UTF-8",
  ];

  for (const p of people) {
    const ref = gedcomRef(p.id);
    const row = byId.get(p.id);
    const pathKey = row ? buildPathForPerson(row, byId).pathKey : p.firstName;
    lines.push(`0 ${ref} INDI`);
    lines.push(`1 NAME ${p.firstName}`);
    lines.push(`1 SEX ${p.gender === "MALE" ? "M" : "F"}`);
    lines.push(`1 NOTE PATH ${pathKey}`);
    if (p.isDeceased) lines.push("1 DEAT Y");
    if (p.deathDate) lines.push(`2 DATE ${p.deathDate.slice(0, 10)}`);
    if (p.fatherId) lines.push(`1 FAMC ${gedcomRef(`fam_${p.fatherId}_${p.id}`)}`);
  }

  for (const p of people) {
    if (!p.fatherId) continue;
    const fam = gedcomRef(`fam_${p.fatherId}_${p.id}`);
    lines.push(`0 ${fam} FAM`);
    lines.push(`1 HUSB ${gedcomRef(p.fatherId)}`);
    lines.push(`1 CHIL ${gedcomRef(p.id)}`);
    if (p.motherId) lines.push(`1 WIFE ${gedcomRef(p.motherId)}`);
  }

  lines.push("0 TRLR");
  return lines.join("\n");
}

/** استيراد إضافي — يقرأ NAME و PATH من الملاحظات */
export function parseGedcom7Indi(text: string): { firstName: string; pathKey: string | null }[] {
  const lines = text.split(/\r?\n/);
  const out: { firstName: string; pathKey: string | null }[] = [];
  let firstName = "";
  let pathKey: string | null = null;
  for (const line of lines) {
    const m = line.match(/^0 @\w+@ INDI$/);
    if (m) {
      if (firstName) out.push({ firstName, pathKey });
      firstName = "";
      pathKey = null;
      continue;
    }
    if (line.startsWith("1 NAME ")) firstName = line.slice(7).trim();
    if (line.startsWith("1 NOTE PATH ")) pathKey = line.slice(12).trim();
  }
  if (firstName) out.push({ firstName, pathKey });
  return out;
}