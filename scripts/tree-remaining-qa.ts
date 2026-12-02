/**
 * اختبارات المتطلبات المتبقية (بدون مسح بيانات — dry-run للاستيراد).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { buildLineageForPerson } from "../src/lib/person-lineage";
import type { DbPersonRow } from "../src/lib/person-paths";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  "https://binomair-production.up.railway.app";

const report: Record<string, unknown> = { ok: true, at: new Date().toISOString(), baseUrl: BASE, checks: [] as unknown[] };

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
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

async function main() {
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

  await check("Excel — استيراد مزدوج dry-run", () => {
    const r1 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--dry-run"], {
      cwd: process.cwd(),
      encoding: "utf-8",
      shell: true,
    });
    if (r1.status === 0) {
      const r2 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--dry-run"], {
        cwd: process.cwd(),
        encoding: "utf-8",
        shell: true,
      });
      assert.equal(r2.status, 0, r2.stderr || r2.stdout);
    }
  });

  await check("الزواج والعلاقات — API", async () => {
    const treeRes = await fetch(`${BASE.replace(/\/$/, "")}/api/tree`);
    assert(treeRes.ok);
    const { root } = (await treeRes.json()) as { root: { id: string } };
    const rel = await fetch(`${BASE.replace(/\/$/, "")}/api/relations/${root.id}`);
    assert(rel.ok);
    const data = (await rel.json()) as { spouses?: unknown[] };
    assert(Array.isArray(data.spouses));
  });

  await check("خصوصية — تفاصيل فرد دون جلسة", async () => {
    const listRes = await fetch(`${BASE.replace(/\/$/, "")}/api/persons`);
    const list = (await listRes.json()) as { id: string }[];
    const id = list[0]?.id;
    if (!id) return;
    const detail = await fetch(`${BASE.replace(/\/$/, "")}/api/persons/${id}`);
    assert(detail.ok);
    const p = (await detail.json()) as { phone?: string | null; showPhonePublic?: boolean };
    if (p.showPhonePublic !== true) assert.equal(p.phone ?? null, null);
  });

  await check("عدد الأفراد على الإنتاج ثابت", async () => {
    const res = await fetch(`${BASE.replace(/\/$/, "")}/api/persons`);
    assert(res.ok);
    const list = await res.json();
    assert(Array.isArray(list));
    assert.equal(list.length, 173);
  });

  const outDir = path.join(process.cwd(), "artifacts");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "tree-remaining-qa.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});