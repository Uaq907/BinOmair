import type { D3TreeNode } from "@/lib/tree";
import { POSTER_HORIZONTAL_LAYOUT_VERSION } from "@/lib/poster-horizontal/engine";

const KEY = `binomair.tree.client.v${POSTER_HORIZONTAL_LAYOUT_VERSION}`;

type Entry = { root: D3TreeNode; savedAt: number };

export function readCachedTreeRoot(maxAgeMs = 5 * 60_000): D3TreeNode | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { root, savedAt } = JSON.parse(raw) as Entry;
    if (!root?.id || Date.now() - savedAt > maxAgeMs) return null;
    return root;
  } catch {
    return null;
  }
}

export function writeCachedTreeRoot(root: D3TreeNode | null) {
  if (typeof window === "undefined" || !root) return;
  try {
    const entry: Entry = { root, savedAt: Date.now() };
    sessionStorage.setItem(KEY, JSON.stringify(entry));
  } catch {
    /* quota */
  }
}

export function invalidateClientTreeCache() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}