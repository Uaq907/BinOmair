import type { Gender } from "@prisma/client";
import { buildPathForPerson, indexDbByPath, type DbPersonRow } from "@/lib/person-paths";
import { parseGedcom7Indi } from "@/lib/gedcom7";

export type GedcomImportResult = {
  total: number;
  skippedExisting: number;
  created: number;
  skippedNoPath: number;
  skippedNoFather: number;
  errors: string[];
};

function parentPathKey(pathKey: string): string | null {
  const parts = pathKey.split(" > ").map((s) => s.trim()).filter(Boolean);
  if (parts.length <= 1) return null;
  return parts.slice(0, -1).join(" > ");
}

export function planGedcomImport(
  text: string,
  people: DbPersonRow[],
): {
  toCreate: { firstName: string; pathKey: string; fatherId: string; gender: Gender }[];
  result: Omit<GedcomImportResult, "created">;
} {
  const indi = parseGedcom7Indi(text);
  const { byPath } = indexDbByPath(people);
  const errors: string[] = [];
  let skippedExisting = 0;
  let skippedNoPath = 0;
  let skippedNoFather = 0;
  const toCreate: { firstName: string; pathKey: string; fatherId: string; gender: Gender }[] = [];

  for (const row of indi) {
    if (!row.pathKey) {
      skippedNoPath++;
      continue;
    }
    if (byPath.has(row.pathKey)) {
      skippedExisting++;
      continue;
    }
    const parentKey = parentPathKey(row.pathKey);
    if (!parentKey) {
      skippedNoFather++;
      continue;
    }
    const fathers = byPath.get(parentKey);
    if (!fathers?.length) {
      skippedNoFather++;
      continue;
    }
    if (fathers.length > 1) {
      errors.push(`مسار أب غامض: ${parentKey}`);
      continue;
    }
    toCreate.push({
      firstName: row.firstName,
      pathKey: row.pathKey,
      fatherId: fathers[0]!.id,
      gender: "MALE",
    });
    const phantom: DbPersonRow = {
      id: `pending:${row.pathKey}`,
      firstName: row.firstName,
      fatherId: fathers[0]!.id,
      motherId: null,
      gender: "MALE",
      isTreeRoot: false,
      treeDisplayName: null,
      isDeceased: false,
      phone: null,
      photoUrl: null,
      notes: null,
      fatherNameText: null,
    };
    const list = byPath.get(row.pathKey) ?? [];
    list.push(phantom);
    byPath.set(row.pathKey, list);
    const byId = new Map(people.map((p) => [p.id, p]));
    byId.set(phantom.id, phantom);
    buildPathForPerson(phantom, byId);
  }

  toCreate.sort((a, b) => a.pathKey.localeCompare(b.pathKey, "ar"));

  return {
    toCreate,
    result: {
      total: indi.length,
      skippedExisting,
      skippedNoPath,
      skippedNoFather,
      errors,
    },
  };
}