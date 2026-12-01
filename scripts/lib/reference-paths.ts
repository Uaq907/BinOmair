import { familySeedTree, type SeedNode } from "../../prisma/seed-data";

export type ReferencePerson = {
  path: string[];
  pathKey: string;
  firstName: string;
  gender: "MALE" | "FEMALE";
  isTreeRoot: boolean;
  treeDisplayName: string | null;
};

export function walkReference(node: SeedNode, path: string[] = [], out: ReferencePerson[] = []): ReferencePerson[] {
  const displayRootName = node.isTreeRoot ? node.treeDisplayName ?? node.firstName : node.firstName;
  const pathSegment = node.isTreeRoot ? (node.treeDisplayName ?? node.firstName) : node.firstName;
  const nextPath = [...path, pathSegment];
  out.push({
    path: nextPath,
    pathKey: nextPath.join(" > "),
    firstName: node.firstName,
    gender: node.gender,
    isTreeRoot: Boolean(node.isTreeRoot),
    treeDisplayName: node.treeDisplayName ?? null,
  });
  for (const c of node.children ?? []) walkReference(c, nextPath, out);
  return out;
}

export function listReferencePersons(): ReferencePerson[] {
  return walkReference(familySeedTree);
}