import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { buildForest, toD3Hierarchy, type D3TreeNode } from "@/lib/tree";
import { buildLazyD3Tree } from "@/lib/tree-lazy";
import type { DbPersonRow } from "@/lib/person-paths";
import {
  enrichPeopleForTree,
  type TreePersonDbRow,
} from "@/lib/tree-person-enrich";
import { findDetachedPersons, type DetachedPersonSummary } from "@/lib/tree-detached";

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
  fatherNameText: true,
  showFullNamePublic: true,
  showFatherNamePublic: true,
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
function buildD3FromDbRows(rows: TreePersonDbRow[]): D3TreeNode | null {
  if (!rows.length) return null;
  return toD3Hierarchy(buildForest(enrichPeopleForTree(rows)));
}

export const getCachedFullTree = unstable_cache(
  async (): Promise<D3TreeNode | null> => {
    const people = await fetchTreePeople();
    return buildD3FromDbRows(people as TreePersonDbRow[]);
  },
  ["binomair-full-tree-v4-full-open"],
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
    return buildLazyD3Tree(
      enrichPeopleForTree(people as TreePersonDbRow[]),
      options.maxDepth ?? 4,
    );
  }
  return getCachedFullTree();
}

export const getCachedDetachedPersons = unstable_cache(
  async (): Promise<DetachedPersonSummary[]> => {
    const [people, root] = await Promise.all([fetchTreePeople(), getCachedFullTree()]);
    return findDetachedPersons(root, people);
  },
  ["binomair-detached-persons-v1"],
  { tags: [TREE_DATA_CACHE_TAG], revalidate: 120 },
);