import type { TreeLayoutStyle } from "@/lib/tree-layout-styles";

/** @deprecated العرض العام يستخدم محرك design-lab (مقاعد عمودية بدون تداخل) */
export const FIXED_TREE_LAYOUT: TreeLayoutStyle = "cartesian";

/** @deprecated اختيار الشكل أُزيل من الواجهة — يُعاد دائماً الملصق الأفقي */
export const TREE_LAYOUT_STORAGE_KEY = "binomair.treeLayout.v1";

export async function resolveInitialTreeLayout(): Promise<TreeLayoutStyle> {
  return FIXED_TREE_LAYOUT;
}