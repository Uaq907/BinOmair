/**
 * مقارنة شجرة الملصق (poster-image-tree) مع قاعدة البيانات — لا يحذف ولا يعدّل.
 */
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { listPosterPersons } from "../data/poster-image-tree";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "./lib/person-paths";

const prisma = new PrismaClient();

async function loadPeople(arg?: string): Promise<DbPersonRow[]> {
  if (arg?.endsWith(".json")) {
    let text = readFileSync(arg, "utf8");
    const jsonStart = text.indexOf("{");
    if (jsonStart > 0) text = text.slice(jsonStart);
    const raw = JSON.parse(text) as {
      people?: DbPersonRow[];
      persons?: DbPersonRow[];
    };
    const list = raw.people ?? raw.persons;
    if (!list?.length) throw new Error("ملف JSON بدون أشخاص");
    return list;
  }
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
  const source = process.argv[2];
  const poster = listPosterPersons();
  const posterKeys = new Set(poster.map((p) => p.pathKey));
  const people = await loadPeople(source);
  const { byId, byPath } = indexDbByPath(people);

  const missingInDb: { pathKey: string; firstName: string }[] = [];
  const fatherMismatches: {
    pathKey: string;
    personId: string;
    dbFatherPath: string;
    expectedFatherPath: string;
  }[] = [];
  const ambiguousPosterMatch: { pathKey: string; count: number }[] = [];

  for (const ref of poster) {
    const matches = byPath.get(ref.pathKey) ?? [];
    if (matches.length > 1) {
      ambiguousPosterMatch.push({ pathKey: ref.pathKey, count: matches.length });
    }
    if (!matches.length) {
      missingInDb.push({ pathKey: ref.pathKey, firstName: ref.firstName });
      continue;
    }

    const parentPath = ref.path.slice(0, -1);
    const parentKey = parentPath.join(" > ");
    const expectedParentId = parentPath.length
      ? (byPath.get(parentKey)?.[0]?.id ?? null)
      : null;

    for (const person of matches) {
      if (person.fatherId !== expectedParentId) {
        const dbFather = person.fatherId ? byId.get(person.fatherId) : undefined;
        const dbFatherPath = dbFather ? buildPathForPerson(dbFather, byId).pathKey : "(بدون أب)";
        fatherMismatches.push({
          pathKey: ref.pathKey,
          personId: person.id,
          dbFatherPath,
          expectedFatherPath: parentKey || "(جذر)",
        });
      }
    }
  }

  const dbPathKeys = new Set<string>();
  for (const p of people) {
    dbPathKeys.add(buildPathForPerson(p, byId).pathKey);
  }
  const extraInDbNotOnPoster = [...dbPathKeys].filter((k) => !posterKeys.has(k)).sort((a, b) =>
    a.localeCompare(b, "ar"),
  );

  const report = {
    auditedAt: new Date().toISOString(),
    posterPersonCount: poster.length,
    databasePersonCount: people.length,
    uniquePathsInDatabase: dbPathKeys.size,
    missingOnPosterInDatabase: missingInDb.length,
    extraInDatabaseNotOnPoster: extraInDbNotOnPoster.length,
    fatherLinkMismatches: fatherMismatches.length,
    duplicatePathInDatabase: ambiguousPosterMatch.length,
    missingPaths: missingInDb,
    fatherMismatchDetails: fatherMismatches,
    extraPathsInDatabase: extraInDbNotOnPoster,
    duplicatePathDetails: ambiguousPosterMatch,
  };

  const outPath = process.argv[3];
  const text = JSON.stringify(report, null, 2);
  if (outPath) {
    const fs = await import("node:fs");
    fs.writeFileSync(outPath, text, "utf8");
    console.log("wrote", outPath);
  }
  console.log(text);
  process.exit(
    missingInDb.length || fatherMismatches.length ? 1 : 0,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(2);
  })
  .finally(() => prisma.$disconnect());