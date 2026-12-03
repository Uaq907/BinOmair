import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy, type D3TreeNode } from "@/lib/tree";
import { buildLazyD3Tree } from "@/lib/tree-lazy";
import type { DbPersonRow } from "@/lib/person-paths";

export const TREE_DATA_CACHE_TAG = "tree-data";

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

const ancestrySelect = {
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
  emirate: true,
  showFullNamePublic: true,
  showFatherNamePublic: true,
  showEmiratePublic: true,
} as const;

export type CachedAncestryRow = DbPersonRow & {
  emirate?: string | null;
  showFullNamePublic?: boolean;
  showFatherNamePublic?: boolean;
  showEmiratePublic?: boolean;
};

async function fetchTreePeople() {
  return prisma.person.findMany({ select: personSelect, orderBy: { firstName: "asc" } });
}

/** شجرة كاملة — تُخزَّن مؤقتاً وتُبطَل عند الإضافة/التعديل */
export const getCachedFullTree = unstable_cache(
  async (): Promise<D3TreeNode | null> => {
    const people = await fetchTreePeople();
    if (!people.length) return null;
    const enriched = people.map((p) => ({
      ...p,
      displayName: p.treeDisplayName ?? p.firstName,
    }));
    return toD3Hierarchy(buildForest(enriched));
  },
  ["binomair-full-tree-v1"],
  { tags: [TREE_DATA_CACHE_TAG], revalidate: 120 },
);

/** فهرس الأشخاص لبطاقات التفاصيل والبحث — نفس التخزين المؤقت */
export const getCachedPersonIndex = unstable_cache(
  async (): Promise<CachedAncestryRow[]> => {
    return prisma.person.findMany({
      select: ancestrySelect,
      orderBy: { firstName: "asc" },
    }) as Promise<CachedAncestryRow[]>;
  },
  ["binomair-person-index-v1"],
  { tags: [TREE_DATA_CACHE_TAG], revalidate: 120 },
);

export const getCachedSiteSettings = unstable_cache(
  async () => prisma.systemSettings.findUnique({ where: { id: "default" } }),
  ["binomair-site-settings-v1"],
  { tags: [TREE_DATA_CACHE_TAG], revalidate: 300 },
);

export async function loadPublicTreeCached(options?: {
  lazy?: boolean;
  maxDepth?: number;
}): Promise<D3TreeNode | null> {
  if (options?.lazy) {
    const people = await fetchTreePeople();
    if (!people.length) return null;
    const enriched = people.map((p) => ({
      ...p,
      displayName: p.treeDisplayName ?? p.firstName,
    }));
    return buildLazyD3Tree(enriched, options.maxDepth ?? 4);
  }
  return getCachedFullTree();
}