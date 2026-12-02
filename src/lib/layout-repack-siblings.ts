import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  packHorizontalLayer,
  packVerticalLayer,
  siblingGapForCount,
} from "@/lib/poster-tier-layout";

function branchOfChild(
  parentId: string,
  child: D3TreeNode,
  branchMap: Map<string, BranchKey>,
): BranchKey {
  return branchMap.get(child.id) ?? branchMap.get(parentId) ?? "mohammed";
}

/** إعادة توزيع الإخوة في صف/عمود بعد ضغط الإحداثيات حتى لا تتكدس الأسماء */
export function repackCartesianSiblingLayers(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  ctx?: LayoutMeasureContext,
  depthInBranch = -1,
): void {
  const children = displayRoot.children ?? [];
  const childDepth = depthInBranch + 1;
  const skipFork =
    children.some((c) => c.data.firstName === "علي" || c.data.firstName === "خليفة") &&
    (displayRoot.data.firstName === "محمد" || displayRoot.data.isTreeRoot);
  if (children.length > 1 && !skipFork) {
    const sampleBranch = branchOfChild(displayRoot.id, children[0]!, branchMap);
    const useHorizontal =
      sampleBranch === "mohammed" ||
      sampleBranch === "center" ||
      displayRoot.data.isTreeRoot;
    const gap = siblingGapForCount(children.length, useHorizontal ? "h" : "v");
  if (useHorizontal) {
      const ys = children.map((c) => positions.get(c.id)?.y ?? 0);
      const fixedY = ys.reduce((a, b) => a + b, 0) / children.length;
      packHorizontalLayer(children, childDepth, fixedY, gap, ctx, positions);
    } else {
      const xs = children.map((c) => positions.get(c.id)?.x ?? 0);
      const fixedX = xs.reduce((a, b) => a + b, 0) / children.length;
      packVerticalLayer(children, childDepth, fixedX, gap, ctx, positions);
    }
  }

  for (const c of children) {
    repackCartesianSiblingLayers(c, positions, branchMap, ctx, childDepth);
  }
}