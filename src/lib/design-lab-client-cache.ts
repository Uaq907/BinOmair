import type { D3TreeNode } from "@/lib/tree";
import { DESIGN_LAB_LAYOUT_VERSION } from "@/lib/design-lab/version";

const KEY = `binomair.design-lab.v${DESIGN_LAB_LAYOUT_VERSION}`;

type Entry = { root: D3TreeNode; savedAt: number };

export function readDesignLabTreeCache(maxAgeMs = 5 * 60_000): D3TreeNode | null {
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

export function writeDesignLabTreeCache(root: D3TreeNode | null) {
  if (typeof window === "undefined" || !root) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ root, savedAt: Date.now() } satisfies Entry));
  } catch {
    /* quota */
  }
}