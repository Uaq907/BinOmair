import type { Gender } from "@prisma/client";
import { parseCsv } from "@/lib/csv-parse";
import { findSimilarPersons, type SimilarPerson } from "@/lib/person-similar";
import { prisma } from "@/lib/prisma";
import type { PersonInput } from "@/lib/person-service";
import type { SessionUser } from "@/lib/auth";
import { canModerate } from "@/lib/auth";
import { canCreateUnderParent } from "@/lib/permissions";

const HEADER_ALIASES: Record<string, string> = {
  firstname: "firstName",
  "الاسم": "firstName",
  "الاسم_الأول": "firstName",
  gender: "gender",
  "الجنس": "gender",
  fatherid: "fatherId",
  "معرف_الأب": "fatherId",
  motherid: "motherId",
  "معرف_الأم": "motherId",
  fatherfirstname: "fatherFirstName",
  "اسم_الأب": "fatherFirstName",
  motherfirstname: "motherFirstName",
  "اسم_الأم": "motherFirstName",
  fathernametext: "fatherNameText",
  "اسم_الأب_نص": "fatherNameText",
  phone: "phone",
  "الهاتف": "phone",
  notes: "notes",
  "ملاحظات": "notes",
  isdeceased: "isDeceased",
  "متوفى": "isDeceased",
  deathdate: "deathDate",
  "تاريخ_الوفاة": "deathDate",
  givenumber: "graveNumber",
  "رقم_القبر": "graveNumber",
};

export type BulkImportRow = {
  line: number;
  firstName: string;
  gender: Gender;
  fatherId: string | null;
  motherId: string | null;
  fatherNameText: string | null;
  phone: string | null;
  notes: string | null;
  isDeceased: boolean;
  deathDate: string | null;
  graveNumber: string | null;
};

export type BulkRowPreview =
  | { line: number; status: "ready"; payload: PersonInput }
  | { line: number; status: "error"; errors: string[] }
  | {
      line: number;
      status: "similar";
      payload: PersonInput;
      candidates: SimilarPerson[];
    }
  | {
      line: number;
      status: "pending_review";
      payload: PersonInput;
      message: string;
    };

function normalizeHeader(h: string): string {
  const key = h.trim().toLowerCase().replace(/\s+/g, "_");
  return HEADER_ALIASES[key] ?? key;
}

function parseGender(raw: string): Gender | null {
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (v === "male" || v === "m" || v === "ذكر" || v === "رجل") return "MALE";
  if (v === "female" || v === "f" || v === "أنثى" || v === "انثى" || v === "أنثي") return "FEMALE";
  return null;
}

function parseBool(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "نعم" || v === "متوفى";
}

function cell(row: string[], idx: Map<string, number>, key: string): string {
  const i = idx.get(key);
  if (i === undefined) return "";
  return row[i] ?? "";
}

async function resolveParentByName(
  firstName: string,
  role: "father" | "mother",
): Promise<{ id: string | null; error?: string }> {
  const trimmed = firstName.trim();
  if (!trimmed) return { id: null };
  const matches = await prisma.person.findMany({
    where: { firstName: { equals: trimmed, mode: "insensitive" } },
    select: { id: true, firstName: true, gender: true },
    take: 10,
  });
  if (!matches.length) {
    return { id: null, error: `لم يُعثر على ${role === "father" ? "الأب" : "الأم"} بالاسم: ${trimmed}` };
  }
  if (matches.length > 1) {
    return {
      id: null,
      error: `الاسم «${trimmed}» يطابق أكثر من شخص — استخدم ${role === "father" ? "fatherId" : "motherId"}`,
    };
  }
  return { id: matches[0]!.id };
}

export function rowsFromCsv(csvText: string): { error?: string; rows: BulkImportRow[] } {
  const table = parseCsv(csvText);
  if (!table.length) return { error: "الملف فارغ", rows: [] };

  const header = table[0]!.map(normalizeHeader);
  const idx = new Map<string, number>();
  header.forEach((h, i) => idx.set(h, i));

  if (!idx.has("firstName") || !idx.has("gender")) {
    return {
      error: "يجب أن يحتوي الصف الأول على الأعمدة: firstName و gender (أو الاسم والجنس)",
      rows: [],
    };
  }

  const rows: (BulkImportRow & { _errors?: string[] })[] = [];
  for (let r = 1; r < table.length; r++) {
    const line = table[r]!;
    if (!line.some((c) => c.trim())) continue;

    const firstName = cell(line, idx, "firstName");
    const gender = parseGender(cell(line, idx, "gender"));
    const errors: string[] = [];
    if (!firstName) errors.push("الاسم مطلوب");
    if (!gender) errors.push("الجنس غير صالح (MALE/FEMALE أو ذكر/أنثى)");

    const row: BulkImportRow & { _errors?: string[] } = {
      line: r + 1,
      firstName,
      gender: gender ?? "MALE",
      fatherId: cell(line, idx, "fatherId") || null,
      motherId: cell(line, idx, "motherId") || null,
      fatherNameText: cell(line, idx, "fatherNameText") || null,
      phone: cell(line, idx, "phone") || null,
      notes: cell(line, idx, "notes") || null,
      isDeceased: parseBool(cell(line, idx, "isDeceased")),
      deathDate: cell(line, idx, "deathDate") || null,
      graveNumber: cell(line, idx, "graveNumber") || null,
    };
    if (errors.length) row._errors = errors;
    rows.push(row);
  }

  return { rows };
}

export async function enrichBulkRows(rows: BulkImportRow[]): Promise<{
  previews: BulkRowPreview[];
}> {
  const previews: BulkRowPreview[] = [];

  for (const row of rows) {
    const inlineErrors = (row as BulkImportRow & { _errors?: string[] })._errors;
    if (inlineErrors?.length) {
      previews.push({ line: row.line, status: "error", errors: inlineErrors });
      continue;
    }

    let fatherId = row.fatherId;
    let motherId = row.motherId;
    const errors: string[] = [];

    const fatherFirst = (row as { fatherFirstName?: string }).fatherFirstName;
    if (!fatherId && fatherFirst) {
      const res = await resolveParentByName(fatherFirst, "father");
      if (res.error) errors.push(res.error);
      else fatherId = res.id;
    }

    const motherFirst = (row as { motherFirstName?: string }).motherFirstName;
    if (!motherId && motherFirst) {
      const res = await resolveParentByName(motherFirst, "mother");
      if (res.error) errors.push(res.error);
      else motherId = res.id;
    }

    if (errors.length) {
      previews.push({ line: row.line, status: "error", errors });
      continue;
    }

    const payload: PersonInput = {
      firstName: row.firstName.trim(),
      gender: row.gender,
      fatherId,
      motherId,
      fatherNameText: row.fatherNameText,
      notes: row.notes,
      phone: row.phone,
      isDeceased: row.isDeceased,
      deathDate: row.deathDate,
      graveNumber: row.graveNumber,
    };

    previews.push({ line: row.line, status: "ready", payload });
  }

  return { previews };
}

/** Resolves fatherFirstName / motherFirstName from raw CSV columns. */
export function attachNameColumnsFromCsv(
  csvText: string,
  rows: BulkImportRow[],
): BulkImportRow[] {
  const table = parseCsv(csvText);
  const header = table[0]!.map(normalizeHeader);
  const idx = new Map<string, number>();
  header.forEach((h, i) => idx.set(h, i));

  return rows.map((row) => {
    const line = table[row.line - 1];
    if (!line) return row;
    const extended = row as BulkImportRow & {
      fatherFirstName?: string;
      motherFirstName?: string;
    };
    extended.fatherFirstName = cell(line, idx, "fatherFirstName");
    extended.motherFirstName = cell(line, idx, "motherFirstName");
    return extended;
  });
}

export async function previewBulkImport(
  csvText: string,
  session: SessionUser,
): Promise<{ error?: string; previews: BulkRowPreview[]; total: number }> {
  const parsed = rowsFromCsv(csvText);
  if (parsed.error) return { error: parsed.error, previews: [], total: 0 };

  const withNames = attachNameColumnsFromCsv(csvText, parsed.rows);
  const { previews: base } = await enrichBulkRows(withNames);
  const previews: BulkRowPreview[] = [];

  for (const item of base) {
    if (item.status !== "ready" && item.status !== "similar") {
      previews.push(item);
      continue;
    }

    const payload = item.status === "ready" ? item.payload : item.payload;
    const allowed = await canCreateUnderParent(session, payload.fatherId, payload.motherId);
    if (!allowed && !canModerate(session.role)) {
      previews.push({
        line: item.line,
        status: "pending_review",
        payload,
        message: "خارج نطاق أسرتك — سيُرسل كطلب مراجعة",
      });
      continue;
    }

    const similar = await findSimilarPersons(payload.firstName, {
      fatherId: payload.fatherId ?? null,
    });
    if (similar.length) {
      previews.push({
        line: item.line,
        status: "similar",
        payload,
        candidates: similar,
      });
    } else {
      previews.push({ line: item.line, status: "ready", payload });
    }
  }

  return { previews, total: previews.length };
}

export async function commitBulkImport(
  previews: BulkRowPreview[],
  session: SessionUser,
  opts: { confirmLines: Set<number>; createPerson: (p: PersonInput) => Promise<{ id: string }> },
): Promise<{
  created: number;
  pending: number;
  skipped: number;
  failures: { line: number; error: string }[];
}> {
  let created = 0;
  let pending = 0;
  let skipped = 0;
  const failures: { line: number; error: string }[] = [];

  for (const item of previews) {
    if (item.status === "error") {
      skipped += 1;
      continue;
    }

    if (item.status === "similar" && !opts.confirmLines.has(item.line)) {
      skipped += 1;
      continue;
    }

    const payload =
      item.status === "ready" || item.status === "similar" || item.status === "pending_review"
        ? item.payload
        : null;
    if (!payload) {
      skipped += 1;
      continue;
    }

    const needsReview =
      item.status === "pending_review" ||
      (!canModerate(session.role) &&
        !(await canCreateUnderParent(session, payload.fatherId, payload.motherId)));

    if (needsReview) {
      await prisma.changeRequest.create({
        data: {
          type: "CREATE",
          status: "PENDING",
          payload,
          submittedBy: session.email,
        },
      });
      pending += 1;
      continue;
    }

    try {
      const person = await opts.createPerson(payload);
      await prisma.auditLog.create({
        data: {
          userId: session.id,
          action: "CREATE",
          entity: "Person",
          entityId: person.id,
          details: { bulkImport: true, line: item.line, ...payload },
        },
      });
      created += 1;
    } catch (e) {
      failures.push({
        line: item.line,
        error: e instanceof Error ? e.message : "فشل الإنشاء",
      });
    }
  }

  return { created, pending, skipped, failures };
}

export const BULK_CSV_TEMPLATE = `\uFEFFfirstName,gender,fatherId,motherId,fatherFirstName,motherFirstName,fatherNameText,phone,notes,isDeceased,deathDate,graveNumber
مثال_ابن,MALE,,,اسم_الأب_في_الشجرة,,,0500000000,ملاحظة اختيارية,لا,,,
`;