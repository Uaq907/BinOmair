import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy, type D3TreeNode } from "@/lib/tree";
import { buildLazyD3Tree } from "@/lib/tree-lazy";

const personSelect = {
  id: true,
  firstName: true,
  gender: true,
  isDeceased: true,
  isTreeRoot: true,
  treeDisplayName: true,
  photoUrl: true,
  showPhotoPublic: true,
  fatherId: true,
  motherId: true,
  siblingOrder: true,
} as const;

export async function loadPublicTree(options?: {
  lazy?: boolean;
  maxDepth?: number;
}): Promise<D3TreeNode | null> {
  const people = await prisma.person.findMany({
    select: personSelect,
  });

  if (!people.length) return null;

  const enriched = people.map((p) => ({
    ...p,
    displayName: p.treeDisplayName ?? p.firstName,
  }));

  if (options?.lazy) {
    return buildLazyD3Tree(enriched, options.maxDepth ?? 4);
  }

  return toD3Hierarchy(buildForest(enriched));
}

export async function loadSiteSettings() {
  return prisma.systemSettings.findUnique({ where: { id: "default" } });
}