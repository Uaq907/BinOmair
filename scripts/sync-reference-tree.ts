/**
 * مزامنة إضافية مع القائمة المرجعية:
 * - لا يحذف أشخاصاً
 * - يُنشئ الناقص ويصحّح fatherId
 * - يحافظ على من ليسوا في القائمة
 * - نسخة احتياطية تلقائية قبل التعديل (ما لم يُمرَّر --no-backup)
 */
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { listReferencePersons } from "./lib/reference-paths";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "./lib/person-paths";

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
  const reference = listReferencePersons();

  if (!noBackup && !dryRun) {
    const r = spawnSync("npx", ["tsx", "scripts/backup-database.ts"], {
      stdio: "inherit",
      shell: true,
    });
    if (r.status !== 0) throw new Error("فشل النسخ الاحتياطي");
  }

  let people = await loadPeople();
  const pathToId = new Map<string, string>();

  let created = 0;
  let updatedFather = 0;
  let updatedMeta = 0;

  for (const ref of reference) {
    const parentPath = ref.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedFatherId = parentPath.length ? (pathToId.get(parentKey) ?? null) : null;

    const { byId, byPath } = indexDbByPath(people);
    let matches = byPath.get(ref.pathKey) ?? [];

    if (!matches.length && expectedFatherId !== undefined) {
      const sibling = people.filter(
        (p) =>
          p.firstName === ref.firstName &&
          (expectedFatherId === null ? p.fatherId === null : p.fatherId === expectedFatherId),
      );
      if (sibling.length === 1) {
        const { pathKey } = buildPathForPerson(sibling[0], byId);
        if (pathKey !== ref.pathKey) {
          matches = sibling;
        }
      }
    }

    let person: DbPersonRow | null =
      matches.length > 1
        ? (matches.find((m) => m.siblingOrder === ref.siblingOrder) ?? matches[0])
        : (matches[0] ?? null);

    if (!person) {
      if (dryRun) {
        console.log(`[dry-run] إنشاء: ${ref.pathKey}`);
        pathToId.set(ref.pathKey, `dry-${ref.pathKey}`);
        created++;
        continue;
      }

      const createdRow = await prisma.person.create({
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
      person = people.find((p) => p.id === createdRow.id) ?? null;
      created++;
    } else {
      const patches: Record<string, unknown> = {};
      if (person.fatherId !== expectedFatherId) {
        patches.fatherId = expectedFatherId;
      }
      if (ref.isTreeRoot && (!person.isTreeRoot || person.treeDisplayName !== ref.treeDisplayName)) {
        patches.isTreeRoot = true;
        patches.treeDisplayName = ref.treeDisplayName;
      }
      if (person.gender !== ref.gender) {
        patches.gender = ref.gender;
      }
      if (person.siblingOrder !== ref.siblingOrder) {
        patches.siblingOrder = ref.siblingOrder;
      }
      if (!dryRun && Object.keys(patches).length) {
        await prisma.person.update({ where: { id: person.id }, data: patches });
        if (patches.fatherId !== undefined) updatedFather++;
        else updatedMeta++;
        people = await loadPeople();
        person = people.find((p) => p.id === person!.id) ?? person;
      } else if (dryRun && Object.keys(patches).length) {
        console.log(`[dry-run] تحديث ${ref.pathKey}:`, patches);
      }
    }

    if (person) pathToId.set(ref.pathKey, person.id);
  }

  await prisma.systemSettings.update({
    where: { id: "default" },
    data: { lastBackupAt: new Date() },
  });

  const finalPeople = await loadPeople();
  const { byPath } = indexDbByPath(finalPeople);
  const refKeys = new Set(reference.map((r) => r.pathKey));
  const extra = [...byPath.keys()].filter((k) => !refKeys.has(k));

  console.log(
    JSON.stringify(
      {
        ok: true,
        dryRun,
        referenceCount: reference.length,
        databaseCount: finalPeople.length,
        created,
        updatedFather,
        updatedMeta,
        preservedOutsideReference: extra.length,
        sampleExtraPaths: extra.slice(0, 15),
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