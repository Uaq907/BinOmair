import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import { countDescendants } from "@/lib/branch-allocation";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

/** يطابق نصف قطر الدائرة المركزية في FamilyTree */
export const ROOT_HUB_RADIUS = 142;

/** المسافة بين حافة المركز وحافة كبسولة رأس الفرع (بكسل تخطيط) */
export const MAIN_BRANCH_EDGE_GAP = 14;

export function mainBranchStemLength(
  main: D3TreeNode,
  branch: Exclude<BranchKey, "center">,
  ctx?: LayoutMeasureContext,
): number {
  const { w, h } = measureLayoutNode(main, 0, ctx);
  const extent = branch === "mohammed" ? h / 2 : w / 2;
  const crowd = 1 + Math.log2(1 + countDescendants(main)) * 0.035;
  return (ROOT_HUB_RADIUS + MAIN_BRANCH_EDGE_GAP + extent) * crowd;
}