/**
 * إعادة استيراد شجرة الملصق (القائمة الأصلية) دون حذف أو مسح.
 * - مطابقة: الاسم + الأب + الجد ثم بقية سلسلة الأجداد.
 * - إن اختلف أي من الثلاثة أو المسار الكامل: إضافة فرد جديد.
 * - إصلاح روابط الأب والبيانات الوصفية دون دمج أو حذف.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { listPosterPersons, type PosterPathPerson } from "../data/poster-image-tree";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "./lib/person-paths";
import {
  fullAncestorPathMatches,
  tripleFromDbPerson,
  tripleFromPath,
  triplesEqual,
} from "./lib/path-triple-match";

const prisma = new PrismaClient();

function parseArgs() {
  const dryRun = process.argv.includes("--dry-run");
  const noBackup = process.argv.includes("--no-backup");
  const reportPath = process.argv.find((a) => a.startsWith("--report="))?.slice(9);
  return { dryRun, noBackup, reportPath };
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

function findExistingForReference(
  ref: PosterPathPerson,
  people: DbPersonRow[],
): DbPersonRow | null {
  const { byId, byPath } = indexDbByPath(people);
  const exact = byPath.get(ref.pathKey);
  if (exact?.length === 1) return exact[0]!;
  if (exact && exact.length > 1) {
    return (
      exact.find((p) => p.siblingOrder === ref.siblingOrder) ?? exact[0]!
    );
  }

  const wantTriple = tripleFromPath(ref.path);

  const tripleMatches = people.filter((p) => {
    if (p.firstName !== ref.firstName) return false;
    return triplesEqual(tripleFromDbPerson(p, byId), wantTriple);
  });

  const fullMatches = tripleMatches.filter((p) =>
    fullAncestorPathMatches(ref.path, p, byId),
  );

  if (fullMatches.length === 1) return fullMatches[0]!;
  if (fullMatches.length > 1) {
    const byOrder = fullMatches.find((p) => p.siblingOrder === ref.siblingOrder);
    return byOrder ?? fullMatches[0]!;
  }

  return null;
}

async function main() {
  const { dryRun, noBackup, reportPath } = parseArgs();
  const reference = listPosterPersons();
  const beforeCount = (await loadPeople()).length;

  if (!noBackup && !dryRun) {
    const r = spawnSync("npx", ["tsx", "scripts/backup-database.ts"], {
      stdio: "inherit",
      shell: true,
    });
    if (r.status !== 0) throw new Error("فشل النسخ الاحتياطي");
  }

  let people = await loadPeople();
  const pathToId = new Map<string, string>();
  const added: {
    pathKey: string;
    firstName: string;
    fatherPath: string;
    id?: string;
  }[] = [];
  const linked: { pathKey: string; id: string; action: "matched" }[] = [];
  const updated: { pathKey: string; id: string; fields: string[] }[] = [];

  for (const ref of reference) {
    const parentPath = ref.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedFatherId = parentPath.length
      ? (pathToId.get(parentKey) ?? null)
      : null;

    if (parentPath.length && pathToId.get(parentKey) === undefined) {
      console.warn("تخطي — مسار الأب غير جاهز:", ref.pathKey);
      continue;
    }

    let person = findExistingForReference(ref, people);

    if (!person) {
      if (dryRun) {
        added.push({
          pathKey: ref.pathKey,
          firstName: ref.firstName,
          fatherPath: parentKey || "(جذر)",
        });
        pathToId.set(ref.pathKey, `dry-${ref.pathKey}`);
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
      added.push({
        pathKey: ref.pathKey,
        firstName: ref.firstName,
        fatherPath: parentKey || "(جذر)",
        id: row.id,
      });
      continue;
    }

    pathToId.set(ref.pathKey, person.id);
    linked.push({ pathKey: ref.pathKey, id: person.id, action: "matched" });

    const patches: Record<string, unknown> = {};
    const fields: string[] = [];
    if (person.fatherId !== expectedFatherId) {
      patches.fatherId = expectedFatherId;
      fields.push("fatherId");
    }
    if (person.siblingOrder !== ref.siblingOrder) {
      patches.siblingOrder = ref.siblingOrder;
      fields.push("siblingOrder");
    }
    if (ref.isTreeRoot && (!person.isTreeRoot || person.treeDisplayName !== ref.treeDisplayName)) {
      patches.isTreeRoot = true;
      patches.treeDisplayName = ref.treeDisplayName;
      fields.push("isTreeRoot", "treeDisplayName");
    }
    if (person.gender !== ref.gender) {
      patches.gender = ref.gender;
      fields.push("gender");
    }

    if (fields.length && !dryRun) {
      await prisma.person.update({ where: { id: person.id }, data: patches });
      people = await loadPeople();
      updated.push({ pathKey: ref.pathKey, id: person.id, fields });
    }
  }

  const afterCount = dryRun ? beforeCount + added.length : (await loadPeople()).length;

  const report = {
    ok: true,
    dryRun,
    referenceCount: reference.length,
    countBefore: beforeCount,
    countAfter: afterCount,
    addedCount: added.length,
    linkedCount: linked.length,
    updatedCount: updated.length,
    added,
    updated,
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