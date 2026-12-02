import type { DbPersonRow } from "../../src/lib/person-paths";
import { buildPathForPerson } from "../../src/lib/person-paths";

export function pathSegment(person: DbPersonRow): string {
  return person.isTreeRoot && person.treeDisplayName
    ? person.treeDisplayName
    : person.firstName;
}

export type PathTriple = {
  person: string;
  father: string | null;
  grandfather: string | null;
};

export function tripleFromPath(path: string[]): PathTriple {
  const n = path.length;
  return {
    person: path[n - 1] ?? "",
    father: n >= 2 ? path[n - 2]! : null,
    grandfather: n >= 3 ? path[n - 3]! : null,
  };
}

export function tripleFromDbPerson(
  person: DbPersonRow,
  byId: Map<string, DbPersonRow>,
): PathTriple {
  const father = person.fatherId ? byId.get(person.fatherId) : undefined;
  const grandfather =
    father?.fatherId ? byId.get(father.fatherId) : undefined;
  return {
    person: pathSegment(person),
    father: father ? pathSegment(father) : null,
    grandfather: grandfather ? pathSegment(grandfather) : null,
  };
}

export function triplesEqual(a: PathTriple, b: PathTriple): boolean {
  return (
    a.person === b.person &&
    a.father === b.father &&
    a.grandfather === b.grandfather
  );
}

export function fullAncestorPathMatches(
  refPath: string[],
  person: DbPersonRow,
  byId: Map<string, DbPersonRow>,
): boolean {
  const { path } = buildPathForPerson(person, byId);
  if (path.length !== refPath.length) return false;
  return path.every((seg, i) => seg === refPath[i]);
}