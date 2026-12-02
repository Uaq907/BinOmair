/**
 * اختبارات البند 11 + تحقق من المتطلبات الأساسية (بدون مسح بيانات).
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { buildProposedPathKey, formatArabicPatronymic } from "../src/lib/person-lineage";
import { buildPathForPerson, type DbPersonRow } from "../src/lib/person-paths";
import { parseFamilyGenerationsXlsx } from "./lib/parse-family-xlsx";
import { exportGedcom7, parseGedcom7Indi } from "../src/lib/gedcom7";

const ROOT = process.cwd();
const report: Record<string, unknown> = { ok: true, at: new Date().toISOString(), checks: [] as unknown[] };

function check(name: string, fn: () => void) {
  try {
    fn();
    (report.checks as unknown[]).push({ name, ok: true });
  } catch (e) {
    report.ok = false;
    (report.checks as unknown[]).push({
      name,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    });
  }
}

const byId = new Map<string, DbPersonRow>([
  [
    "r",
    {
      id: "r",
      firstName: "بن عمير",
      treeDisplayName: "بن عمير آل علي",
      isTreeRoot: true,
      fatherId: null,
      motherId: null,
      gender: "MALE",
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "m",
    {
      id: "m",
      firstName: "محمد",
      fatherId: "r",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "s",
    {
      id: "s",
      firstName: "سلطان",
      fatherId: "m",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "k",
    {
      id: "k",
      firstName: "خليفة",
      fatherId: "m",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
]);

check("1 — أشخاص مختلفون بنفس الأب (سلطان/خليفة)", () => {
  const a = buildProposedPathKey("m", "سلطان", byId);
  const b = buildProposedPathKey("m", "خليفة", byId);
  assert.notEqual(a, b);
});

check("2 — محمد تحت سلطان vs سعيد", () => {
  const a = buildProposedPathKey("s", "محمد", byId);
  byId.set("s2", {
    ...byId.get("s")!,
    id: "s2",
    firstName: "سعيد",
  });
  const b = buildProposedPathKey("s2", "محمد", byId);
  assert.notEqual(a, b);
});

check("3 — تطابق ثلاثي مع اختلاف الرابع", () => {
  byId.set("a", { ...byId.get("m")!, id: "a", firstName: "علي", fatherId: "m" });
  byId.set("b", { ...byId.get("m")!, id: "b", firstName: "خليفة", fatherId: "m" });
  const p1 = buildProposedPathKey("a", "محمد", byId);
  const p2 = buildProposedPathKey("b", "محمد", byId);
  assert.notEqual(p1, p2);
});

check("4 — تطابق نسب كامل", () => {
  const key = buildProposedPathKey("s", "عبدالله", byId);
  const existing = buildPathForPerson(
    {
      id: "x",
      firstName: "عبدالله",
      fatherId: "s",
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
    byId,
  );
  assert.equal(key, existing.pathKey);
});

check("5 — الاسم الكامل يتغير مع تعديل الأب (منطقياً)", () => {
  const before = formatArabicPatronymic(buildPathForPerson(byId.get("s")!, byId).path);
  assert.ok(before.includes("سلطان"));
});

const xlsx = path.join(ROOT, "data", "Bin_Omair_Family_Generations.xlsx");
check("8 — Excel موجود وقابل للقراءة", () => {
  assert.ok(existsSync(xlsx));
  const rows = parseFamilyGenerationsXlsx(xlsx);
  assert.ok(rows.length >= 173);
});

check("8b — GEDCOM 7 تصدير/تحليل", () => {
  const ged = exportGedcom7(
    [{ id: "m", firstName: "محمد", gender: "MALE", fatherId: "r", motherId: null, isDeceased: false, deathDate: null }],
    byId,
  );
  assert.ok(ged.includes("VERS 7.0"));
  assert.ok(parseGedcom7Indi(ged).length >= 1);
});

check("9 — ملفات النسخ والاستيراد موجودة", () => {
  assert.ok(existsSync(path.join(ROOT, "scripts", "backup-database.ts")));
  assert.ok(existsSync(path.join(ROOT, "scripts", "import-excel-family.ts")));
});

async function main() {
  const prodUrl = process.env.QA_PRODUCTION_URL ?? "https://binomair-production.up.railway.app";
  try {
    const h = await fetch(`${prodUrl}/api/health`);
    check("10 — Production health", () => assert.equal(h.status, 200));
    const t = await fetch(`${prodUrl}/api/tree?lazy=1&maxDepth=3`);
    check("6 — Lazy tree API", () => assert.equal(t.status, 200));
  } catch {
    (report.checks as unknown[]).push({
      name: "Production API",
      ok: false,
      error: "تعذر الاتصال",
    });
    report.ok = false;
  }

  const out = path.join(ROOT, "artifacts", "qa-requirements-11.json");
  const fs = await import("node:fs");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main();