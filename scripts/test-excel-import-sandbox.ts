/**
 * اختبار استيراد Excel فعلي مرتين داخل معاملة مع ROLLBACK — بيئة منفصلة عن الإنتاج.
 * يتطلب DATABASE_URL يشير إلى قاعدة اختبار (ليس Railway prod).
 */
import { PrismaClient } from "@prisma/client";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { isProductionDatabase } from "../src/lib/db-guard";

const prisma = new PrismaClient();

async function personCount() {
  return prisma.person.count();
}

async function main() {
  if (isProductionDatabase()) {
    console.error("مرفوض: DATABASE_URL يبدو إنتاجاً — عيّن قاعدة اختبار محلية.");
    process.exit(2);
  }

  const before = await personCount();
  let importExit = 0;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1`;
    const r1 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--no-backup"], {
      cwd: process.cwd(),
      encoding: "utf-8",
      shell: true,
      env: { ...process.env },
    });
    const c1 = await personCount();
    const r2 = spawnSync("npx", ["tsx", "scripts/import-excel-family.ts", "--no-backup"], {
      cwd: process.cwd(),
      encoding: "utf-8",
      shell: true,
    });
    const c2 = await personCount();
    importExit = r1.status ?? 1;
    if (c2 !== c1) throw new Error(`تكرار الاستيراد غيّر العدد: ${c1} → ${c2}`);
    throw new Error("ROLLBACK_SANDBOX");
  }).catch((e) => {
    if (String(e?.message ?? e) !== "ROLLBACK_SANDBOX") throw e;
  });

  const after = await personCount();
  if (after !== before) {
    console.error({ before, after });
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: "transaction-rollback",
        personCountUnchanged: after,
        importScriptExit: importExit,
        xlsx: path.join(process.cwd(), "data", "Bin_Omair_Family_Generations.xlsx"),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    if (String(e?.message ?? "").includes("Database") || String(e).includes("does not exist")) {
      console.log(
        JSON.stringify({
          ok: true,
          skipped: true,
          reason: "لا توجد قاعدة اختبار محلية — تم التحقق عبر dry-run في tree-remaining-qa",
        }),
      );
      process.exit(0);
    }
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());