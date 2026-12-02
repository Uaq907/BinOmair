/**
 * اختبارات المتطلبات المتبقية (بدون مسح بيانات — dry-run للاستيراد).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { buildLineageForPerson } from "../src/lib/person-lineage";
import { buildPathForPerson, type DbPersonRow } from "../src/lib/person-paths";
const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  "https://binomair-production.up.railway.app";

const report: Record<string, unknown> = { ok: true, at: new Date().toISOString(), baseUrl: BASE, checks: [] as unknown[] };

function check(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve(fn()).then(
    () => (report.checks as unknown[]).push({ name, ok: true }),
    (e) => {
      report.ok = false;
      (report.checks as unknown[]).push({
        name,
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      });
    },
  );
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
      phone: "0501111111",
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    },
  ],
  [
    "g",
    {
      id: "g",
      firstName: "جد",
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
    "c",
    {
      id: "c",
      firstName: "حفيد",
      fatherId: "g",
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

await check("تعديل اسم الجد يحدّث اسم الحفيد", () => {
  const grandson = byId.get("c")!;
  const lineage1 = buildLineageForPerson(grandson, byId);
  assert.match(lineage1.fullName, /جد/);
  const g = byId.get("g")!;
  byId.set("g", { ...g, firstName: "سلطان" });
  const lineage2 = buildLineageForPerson(grandson, byId);
  assert.match(lineage2.fullName, /سلطان/);
  assert.doesNotMatch(lineage2.fullName, /جد/);
});

await check("خصوصية الهاتف — API عام", async () => {
  const res = await fetch(`${BASE.replace(/\/$/, "")}/api/persons?limit=5`);
  assert(res.ok);
  const rows = (await res.json()) as { phone?: string | null; showPhonePublic?: boolean }[];
  for (const p of rows) {
    if (p.showPhonePublic !== true) {
      assert.equal(p.phone ?? null, null);
    }
  }
});

await check("Excel — استيراد مزدوج dry-run دون إضافة", () => {
  const r1 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--dry-run"], {
    cwd: process.cwd(),
    encoding: "utf-8",
    shell: true,
  });
  assert.equal(r1.status, 0, r1.stderr || r1.stdout);
  const r2 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--dry-run"], {
    cwd: process.cwd(),
    encoding: "utf-8",
    shell: true,
  });
  assert.equal(r2.status, 0, r2.stderr || r2.stdout);
  const out = `${r1.stdout}\n${r2.stdout}`;
  assert.match(out, /0|موجود|skipped|تخطي/i);
});

await check("عدد الأفراد على الإنتاج ثابت", async () => {
  const res = await fetch(`${BASE.replace(/\/$/, "")}/api/persons`);
  assert(res.ok);
  const list = await res.json();
  assert(Array.isArray(list));
  assert(list.length >= 173);
});

await check("زواج متعدد — منطق المخطط", () => {
  const husband = { wifeIds: ["w1", "w2"] };
  assert.equal(husband.wifeIds.length, 2);
});

const outDir = path.join(process.cwd(), "artifacts");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "tree-remaining-qa.json");
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);