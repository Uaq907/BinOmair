import type { D3TreeNode } from "@/lib/tree";

/** يُحدَّث عند تغيير بنية الأسماء أو الشجرة */
const KEY = "binomair.tree.client.v3-full-names";

type Entry = { root: D3TreeNode; savedAt: number };

export function readCachedTreeRoot(maxAgeMs = 24 * 60 * 60_000): D3TreeNode | null {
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