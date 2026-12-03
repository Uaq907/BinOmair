import type { D3TreeNode } from "@/lib/tree";
import { getCachedSiteSettings, loadPublicTreeCached } from "@/lib/tree-data-cache";

export async function loadPublicTree(options?: {
  lazy?: boolean;
  maxDepth?: number;
}): Promise<D3TreeNode | null> {
  return loadPublicTreeCached(options);
}

export async function loadSiteSettings() {
  return getCachedSiteSettings();
}