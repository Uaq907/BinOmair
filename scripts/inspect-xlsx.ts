import * as XLSX from "xlsx";
import path from "node:path";

const file = process.argv[2] ?? "C:/Users/Ammar/Downloads/Bin_Omair_Family_Generations.xlsx";
const wb = XLSX.readFile(file);
console.log("sheets", wb.SheetNames);
const sheetName = process.argv[3] ?? wb.SheetNames[0]!;
const ws = wb.Sheets[sheetName]!;
console.log("sheet", sheetName);
const data = XLSX.utils.sheet_to_json<(string | number)[]>(ws, {
  header: 1,
  defval: "",
});
const maxCols = Math.max(...data.map((r) => r.length), 0);
console.log("rows", data.length, "maxCols", maxCols);
for (let i = 0; i < Math.min(15, data.length); i++) {
  const row = data[i] ?? [];
  const cells = row.map((c) => String(c).trim()).filter(Boolean);
  console.log(`r${i}`, cells.join(" | "));
}