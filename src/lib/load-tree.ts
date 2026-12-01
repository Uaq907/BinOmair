import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy, type D3TreeNode } from "@/lib/tree";

export async function loadPublicTree(): Promise<D3TreeNode | null> {
  const people = await prisma.person.findMany({
    select: {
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
    },
  });

  if (!people.length) return null;

  const enriched = people.map((p) => ({
    ...p,
    displayName: p.treeDisplayName ?? p.firstName,
  }));

  return toD3Hierarchy(buildForest(enriched));
}

export async function loadSiteSettings() {
  return prisma.systemSettings.findUnique({ where: { id: "default" } });
}