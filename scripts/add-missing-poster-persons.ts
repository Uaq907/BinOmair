/**
 * إضافة أشخاص ناقصين من شجرة الملصق فقط — لا يحذف ولا يعدّل من موجود.
 */
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { listPosterPersons } from "../data/poster-image-tree";
import { indexDbByPath, type DbPersonRow } from "./lib/person-paths";

const prisma = new PrismaClient();

function parseArgs() {
  const dryRun = process.argv.includes("--dry-run");
  const noBackup = process.argv.includes("--no-backup");
  return { dryRun, noBackup };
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

async function main() {
  const { dryRun, noBackup } = parseArgs();
  const reference = listPosterPersons();

  if (!noBackup && !dryRun) {
    const r = spawnSync("npx", ["tsx", "scripts/backup-database.ts"], {
      stdio: "inherit",
      shell: true,
    });
    if (r.status !== 0) throw new Error("فشل النسخ الاحتياطي");
  }

  let people = await loadPeople();
  const pathToId = new Map<string, string>();
  const added: { pathKey: string; id?: string }[] = [];
  const skippedExisting: string[] = [];

  for (const ref of reference) {
    const parentPath = ref.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedFatherId = parentPath.length ? (pathToId.get(parentKey) ?? null) : null;

    const { byPath } = indexDbByPath(people);
    const matches = byPath.get(ref.pathKey) ?? [];

    if (matches.length >= 1) {
      pathToId.set(ref.pathKey, matches[0].id);
      skippedExisting.push(ref.pathKey);
      continue;
    }

    if (dryRun) {
      added.push({ pathKey: ref.pathKey });
      pathToId.set(ref.pathKey, `dry-${ref.pathKey}`);
      continue;
    }

    if (parentPath.length && expectedFatherId === undefined) {
      console.warn("تخطي — الأب غير معروف بعد:", ref.pathKey);
      continue;
    }

    const row = await prisma.person.create({
      data: {
        firstName: ref.firstName,
        gender: ref.gender,
        fatherId: expectedFatherId,
        motherId: null,
        isTreeRoot: ref.isTreeRoot,
        treeDisplayName: ref.treeDisplayName,
        siblingOrder: ref.siblingOrder,
      },
    });
    people = await loadPeople();
    pathToId.set(ref.pathKey, row.id);
    added.push({ pathKey: ref.pathKey, id: row.id });
  }

  const finalCount = dryRun ? people.length + added.length : (await loadPeople()).length;

  console.log(
    JSON.stringify(
      {
        ok: true,
        dryRun,
        posterReferenceCount: reference.length,
        alreadyPresent: skippedExisting.length,
        addedCount: added.length,
        added,
        totalPersonsAfter: finalCount,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());