import * as XLSX from "xlsx";
import { BULK_CSV_TEMPLATE } from "@/lib/bulk-person-import";

const TEMPLATE_HEADERS = [
  "firstName",
  "gender",
  "fatherId",
  "motherId",
  "fatherFirstName",
  "motherFirstName",
  "fatherNameText",
  "phone",
  "notes",
  "isDeceased",
  "deathDate",
  "graveNumber",
];

export function xlsxBufferToCsvText(buffer: ArrayBuffer): string {
  const wb = XLSX.read(buffer, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]!];
  if (!sheet) throw new Error("الملف لا يحتوي ورقة بيانات");
  return XLSX.utils.sheet_to_csv(sheet);
}

export function buildBulkTemplateXlsx(): Buffer {
  const example = BULK_CSV_TEMPLATE.replace(/^\uFEFF/, "")
    .trim()
    .split("\n")[1]
    ?.split(",") ?? [];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, example]);
  XLSX.utils.book_append_sheet(wb, ws, "نموذج الاستيراد");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export type PersonExportRow = {
  id: string;
  firstName: string;
  gender: string;
  fatherId: string | null;
  motherId: string | null;
  fatherNameText: string | null;
  phone: string | null;
  notes: string | null;
  isDeceased: boolean;
  deathDate: Date | null;
  graveNumber: string | null;
};

export function buildPersonsExportXlsx(rows: PersonExportRow[]): Buffer {
  const headers = ["id", ...TEMPLATE_HEADERS];
  const data = rows.map((p) => [
    p.id,
    p.firstName,
    p.gender,
    p.fatherId ?? "",
    p.motherId ?? "",
    "",
    "",
    p.fatherNameText ?? "",
    p.phone ?? "",
    p.notes ?? "",
    p.isDeceased ? "نعم" : "لا",
    p.deathDate ? p.deathDate.toISOString().slice(0, 10) : "",
    p.graveNumber ?? "",
  ]);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
  XLSX.utils.book_append_sheet(wb, ws, "جميع الأفراد");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}