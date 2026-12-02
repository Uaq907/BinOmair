import { listPosterPersons } from "../../data/poster-image-tree";

const posterGender = new Map<string, "MALE" | "FEMALE">();
for (const p of listPosterPersons()) {
  posterGender.set(p.pathKey, p.gender);
}

const femaleHints = new Set([
  "فاطمة",
  "شيخة",
  "مريم",
  "عائشة",
  "آمنة",
  "حصة",
  "منى",
  "موزة",
  "غاية",
  "ميرة",
  "ميثاء",
  "ريم",
  "شماء",
  "سلامة",
  "مهرة",
  "رقية",
  "أسماء",
  "عهود",
  "خولة",
  "أماني",
  "عليا",
  "نورة",
  "سارة",
  "ابتسام",
  "هناء",
  "جواهر",
  "نوف",
  "روضة",
  "عزة",
  "موضي",
  "شيماء",
  "شيماء",
]);

export function inferGenderFromName(
  firstName: string,
  isTreeRoot: boolean,
): "MALE" | "FEMALE" {
  if (isTreeRoot) return "MALE";
  if (femaleHints.has(firstName.trim())) return "FEMALE";
  return "MALE";
}

export function genderFromPosterPath(pathKey: string): "MALE" | "FEMALE" | null {
  return posterGender.get(pathKey) ?? null;
}