/**
 * تقرير شخص-بشخص: القائمة المرجعية مقابل قاعدة البيانات (أو API).
 * لا يحذف ولا يعدّل — مقارنة المسارات فقط.
 */
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { listReferencePersons } from "./lib/reference-paths";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "./lib/person-paths";

const prisma = new PrismaClient();

async function loadDbPeople(): Promise<DbPersonRow[]> {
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
    },
  });
}

async function loadFromApi(url: string): Promise<DbPersonRow[]> {
  const res = await fetch(url);
  const json = (await res.json()) as { people?: DbPersonRow[] };
  if (json.people?.length) return json.people;
  throw new Error("تنسيق API غير متوقع — استخدم قاعدة البيانات مباشرة أو وسّع /api/tree");
}

async function main() {
  const arg = process.argv[2];
  const reference = listReferencePersons();
  const refKeys = new Set(reference.map((r) => r.pathKey));

  let people: DbPersonRow[];
  if (arg?.startsWith("http")) {
    people = await loadFromApi(arg);
  } else if (arg?.endsWith(".json")) {
    const raw = JSON.parse(readFileSync(arg, "utf8")) as { persons: DbPersonRow[] };
    people = raw.persons;
  } else {
    people = await loadDbPeople();
  }

  const { byId, byPath } = indexDbByPath(people);
  const dbPathKeys = new Set<string>();
  for (const p of people) {
    dbPathKeys.add(buildPathForPerson(p, byId).pathKey);
  }

  const missingInDb = reference.filter((r) => !byPath.has(r.pathKey));
  const fatherMismatches: { pathKey: string; personId: string; fatherId: string | null; expectedFatherPath: string }[] = [];

  for (const ref of reference) {
    const matches = byPath.get(ref.pathKey) ?? [];
    if (matches.length > 1) {
      console.warn(`تحذير: أكثر من سجل لنفس المسار: ${ref.pathKey} (${matches.length})`);
    }
    if (!matches.length) continue;

    const parentPath = ref.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedParent = parentPath.length ? (byPath.get(parentKey)?.[0] ?? null) : null;
    const expectedFatherId = expectedParent?.id ?? null;

    for (const person of matches) {
      if (person.fatherId !== expectedFatherId) {
        fatherMismatches.push({
          pathKey: ref.pathKey,
          personId: person.id,
          fatherId: person.fatherId,
          expectedFatherPath: parentKey || "(جذر)",
        });
      }
    }
  }

  const extraInDb = [...dbPathKeys].filter((k) => !refKeys.has(k));

  const report = {
    auditedAt: new Date().toISOString(),
    referenceCount: reference.length,
    databaseCount: people.length,
    uniquePathsInDb: dbPathKeys.size,
    missingInDatabase: missingInDb.length,
    extraOutsideReference: extraInDb.length,
    fatherMismatches: fatherMismatches.length,
    missingPaths: missingInDb.map((m) => m.pathKey),
    extraPaths: extraInDb.sort((a, b) => a.localeCompare(b, "ar")),
    fatherMismatchDetails: fatherMismatches.slice(0, 50),
  };

  console.log(JSON.stringify(report, null, 2));
  process.exit(missingInDb.length || fatherMismatches.length ? 1 : 0);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(2);
  })
  .finally(() => prisma.$disconnect());