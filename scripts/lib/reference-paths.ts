import { familySeedTree, type SeedNode } from "../../prisma/seed-data";

export type ReferencePerson = {
  path: string[];
  pathKey: string;
  firstName: string;
  gender: "MALE" | "FEMALE";
  isTreeRoot: boolean;
  treeDisplayName: string | null;
  siblingOrder: number;
};

export function walkReference(
  node: SeedNode,
  path: string[] = [],
  out: ReferencePerson[] = [],
  siblingOrder = 0,
): ReferencePerson[] {
  const pathSegment = node.isTreeRoot ? (node.treeDisplayName ?? node.firstName) : node.firstName;
  const nextPath = [...path, pathSegment];
  out.push({
    path: nextPath,
    pathKey: nextPath.join(" > "),
    firstName: node.firstName,
    gender: node.gender,
    isTreeRoot: Boolean(node.isTreeRoot),
    treeDisplayName: node.treeDisplayName ?? null,
    siblingOrder,
  });
  const kids = node.children ?? [];
  for (let i = 0; i < kids.length; i++) walkReference(kids[i], nextPath, out, i);
  return out;
}

export function listReferencePersons(): ReferencePerson[] {
  return walkReference(familySeedTree);
}