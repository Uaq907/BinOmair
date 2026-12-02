/**
 * استيراد إضافي (Append Only) من Bin_Omair_Family_Generations.xlsx
 * — لا تعديل ولا حذف لأشخاص موجودين.
 */
import path from "node:path";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { parseFamilyGenerationsXlsx } from "./lib/parse-family-xlsx";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "./lib/person-paths";
import {
  fullAncestorPathMatches,
  tripleFromDbPerson,
  tripleFromPath,
  triplesEqual,
} from "./lib/path-triple-match";

const prisma = new PrismaClient();

const DEFAULT_XLSX = path.join(
  process.cwd(),
  "data",
  "Bin_Omair_Family_Generations.xlsx",
);

function parseArgs() {
  const dryRun = process.argv.includes("--dry-run");
  const noBackup = process.argv.includes("--no-backup");
  const file =
    process.argv.find((a) => a.endsWith(".xlsx")) ??
    process.argv.find((a) => a.startsWith("--file="))?.slice(7) ??
    DEFAULT_XLSX;
  const reportPath = process.argv.find((a) => a.startsWith("--report="))?.slice(9);
  return { dryRun, noBackup, file, reportPath };
}

async function loadPeople(): Promise<DbPersonRow[]> {
  return prisma.person.findMany({
    select: {
      id: true,
      firstName: true,
      fatherId: true,
      motherId: true,
      gender: true,
      isTreeRoot: true,
      treeDisplayName: true,
      isDeceased: true,
      phone: true,
      photoUrl: true,
      notes: true,
      fatherNameText: true,
      siblingOrder: true,
    },
  });
}

function findExistingPerson(
  pathKey: string,
  path: string[],
  firstName: string,
  people: DbPersonRow[],
): DbPersonRow | null {
  const { byId, byPath } = indexDbByPath(people);
  const exact = byPath.get(pathKey);
  if (exact?.length === 1) return exact[0]!;
  if (exact && exact.length > 1) return exact[0]!;

  const wantTriple = tripleFromPath(path);
  const matches = people.filter((p) => {
    if (p.firstName !== firstName) return false;
    return triplesEqual(tripleFromDbPerson(p, byId), wantTriple);
  });

  const full = matches.filter((p) => fullAncestorPathMatches(path, p, byId));
  if (full.length === 1) return full[0]!;
  if (full.length > 1) return full[0]!;
  return null;
}

function siblingOrderAmong(
  rows: ReturnType<typeof parseFamilyGenerationsXlsx>,
  row: (typeof rows)[0],
): number {
  const parentKey = row.path.slice(0, -1).join(" > ");
  const siblings = rows.filter(
    (r) => r.path.slice(0, -1).join(" > ") === parentKey,
  );
  siblings.sort((a, b) => a.excelId - b.excelId);
  return siblings.findIndex((s) => s.excelId === row.excelId);
}

async function main() {
  const { dryRun, noBackup, file, reportPath } = parseArgs();
  const rows = parseFamilyGenerationsXlsx(file);
  const byPathKey = new Map(rows.map((r) => [r.pathKey, r]));

  const beforeCount = (await loadPeople()).length;

  if (!noBackup && !dryRun) {
    const r = spawnSync("npx", ["tsx", "scripts/backup-database.ts"], {
      stdio: "inherit",
      shell: true,
    });
    if (r.status !== 0) throw new Error("فشل النسخ الاحتياطي");
  }

  let people = await loadPeople();
  const pathToDbId = new Map<string, string>();
  const skipped: string[] = [];
  const added: {
    pathKey: string;
    firstName: string;
    fatherPath: string;
    gender: string;
    id?: string;
  }[] = [];

  for (const row of rows) {
    const parentPath = row.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedFatherId = parentPath.length
      ? (pathToDbId.get(parentKey) ?? null)
      : null;

    if (parentPath.length && !pathToDbId.has(parentKey)) {
      const parentRow = byPathKey.get(parentKey);
      if (parentRow) {
        const parentExisting = findExistingPerson(
          parentKey,
          parentRow.path,
          parentRow.firstName,
          people,
        );
        if (parentExisting) pathToDbId.set(parentKey, parentExisting.id);
      }
    }

    if (parentPath.length && !pathToDbId.has(parentKey)) {
      console.warn("تخطي — الأب غير موجود:", row.pathKey);
      continue;
    }

    const existing = findExistingPerson(row.pathKey, row.path, row.firstName, people);
    if (existing) {
      pathToDbId.set(row.pathKey, existing.id);
      skipped.push(row.pathKey);
      continue;
    }

    const order = siblingOrderAmong(rows, row);

    if (dryRun) {
      added.push({
        pathKey: row.pathKey,
        firstName: row.firstName,
        fatherPath: parentKey || "(جذر)",
        gender: row.gender,
      });
      pathToDbId.set(row.pathKey, `dry-${row.pathKey}`);
      continue;
    }

    const created = await prisma.person.create({
      data: {
        firstName: row.firstName,
        gender: row.gender,
        fatherId: expectedFatherId,
        motherId: null,
        isTreeRoot: row.isTreeRoot,
        treeDisplayName: row.treeDisplayName,
        siblingOrder: order >= 0 ? order : 0,
      },
    });

    people = await loadPeople();
    pathToDbId.set(row.pathKey, created.id);
    added.push({
      pathKey: row.pathKey,
      firstName: row.firstName,
      fatherPath: parentKey || "(جذر)",
      gender: row.gender,
      id: created.id,
    });

    await prisma.auditLog.create({
      data: {
        action: "CREATE",
        entity: "Person",
        entityId: created.id,
        details: { source: "excel-import", pathKey: row.pathKey, appendOnly: true },
      },
    });
  }

  const afterCount = dryRun ? beforeCount + added.length : (await loadPeople()).length;

  const report = {
    ok: true,
    dryRun,
    sourceFile: file,
    excelRowCount: rows.length,
    countBefore: beforeCount,
    countAfter: afterCount,
    skippedExisting: skipped.length,
    addedCount: added.length,
    added,
    ranAt: new Date().toISOString(),
  };

  const text = JSON.stringify(report, null, 2);
  if (reportPath) writeFileSync(reportPath, text, "utf8");
  console.log(text);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());