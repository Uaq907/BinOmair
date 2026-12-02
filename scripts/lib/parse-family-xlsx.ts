import * as XLSX from "xlsx";
import { genderFromPosterPath, inferGenderFromName } from "./infer-gender";

export type ExcelPersonRow = {
  excelId: number;
  excelFatherId: number | null;
  path: string[];
  pathKey: string;
  firstName: string;
  isTreeRoot: boolean;
  treeDisplayName: string | null;
  gender: "MALE" | "FEMALE";
};

function parsePathCells(row: (string | number)[]): string[] {
  const path: string[] = [];
  for (let c = 2; c < row.length; c++) {
    const cell = String(row[c] ?? "").trim();
    if (!cell) break;
    path.push(cell);
  }
  return path;
}

function personFromPath(path: string[]): Pick<
  ExcelPersonRow,
  "firstName" | "isTreeRoot" | "treeDisplayName"
> {
  const leaf = path[path.length - 1] ?? "";
  const isTreeRoot = path.length === 1 && /بن عمير/.test(leaf);
  if (isTreeRoot) {
    return {
      firstName: "بن عمير",
      isTreeRoot: true,
      treeDisplayName: leaf.includes("آل") ? leaf : "بن عمير آل علي",
    };
  }
  return {
    firstName: leaf,
    isTreeRoot: false,
    treeDisplayName: null,
  };
}

export function parseFamilyGenerationsXlsx(filePath: string): ExcelPersonRow[] {
  const wb = XLSX.readFile(filePath);
  const sheet = wb.Sheets["جميع الأفراد"] ?? wb.Sheets[wb.SheetNames[0]!]!;
  const table = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    defval: "",
  });

  const out: ExcelPersonRow[] = [];
  for (let i = 1; i < table.length; i++) {
    const row = table[i] ?? [];
    const excelId = Number(row[0]);
    if (!Number.isFinite(excelId)) continue;
    const fatherRaw = row[1];
    const excelFatherId =
      fatherRaw === "" || fatherRaw === null || fatherRaw === undefined
        ? null
        : Number(fatherRaw);

    const path = parsePathCells(row);
    if (!path.length) continue;

    const meta = personFromPath(path);
    const pathKey = path.join(" > ");
    const gender =
      genderFromPosterPath(pathKey) ??
      inferGenderFromName(meta.firstName, meta.isTreeRoot);

    out.push({
      excelId,
      excelFatherId: Number.isFinite(excelFatherId as number)
        ? (excelFatherId as number)
        : null,
      path,
      pathKey: path.join(" > "),
      ...meta,
      gender,
    });
  }

  out.sort((a, b) => {
    if (a.path.length !== b.path.length) return a.path.length - b.path.length;
    return a.pathKey.localeCompare(b.pathKey, "ar");
  });

  return out;
}