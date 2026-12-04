import {
  DEFAULT_PUBLIC_TREE_LAYOUT,
  parsePublicTreeLayout,
  TREE_LAYOUT_STORAGE_KEY,
  type PublicTreeLayout,
  type TreeLayoutStyle,
} from "@/lib/tree-layout-styles";

export { TREE_LAYOUT_STORAGE_KEY, DEFAULT_PUBLIC_TREE_LAYOUT };
export type { PublicTreeLayout, TreeLayoutStyle };

export function readStoredPublicTreeLayout(): PublicTreeLayout {
  if (typeof window === "undefined") return DEFAULT_PUBLIC_TREE_LAYOUT;
  try {
    return parsePublicTreeLayout(localStorage.getItem(TREE_LAYOUT_STORAGE_KEY));
  } catch {
    return DEFAULT_PUBLIC_TREE_LAYOUT;
  }
}

export function writeStoredPublicTreeLayout(layout: PublicTreeLayout) {
  try {
    localStorage.setItem(TREE_LAYOUT_STORAGE_KEY, layout);
  } catch {
    /* private mode */
  }
}

/** إعدادات الإدارة — ملصق أفقي */
export async function resolveInitialTreeLayout(): Promise<TreeLayoutStyle> {
  return "cartesian";
}