import type { D3TreeNode } from "@/lib/tree";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  hasCollapsibleChildren,
  layoutDisplayName,
} from "@/lib/layout-node-metrics";
import { nodeHeight, nodeWidth } from "@/lib/tree-node-size";

const SEAT_PAD_X = 14;
const SEAT_PAD_Y = 10;
const LINK_GUTTER = 78;

/** أبعاد المقعد — لا تصغير للنص؛ هامش يمنع التداخل البصري */
export function measureDesignSeat(
  node: D3TreeNode,
  depthInBranch: number,
  ctx: LayoutMeasureContext | undefined,
  opts?: { isTreeRoot?: boolean },
) {
  const isMain = depthInBranch === 0 && !opts?.isTreeRoot;
  const tier = isMain ? "main" : "normal";
  const name = layoutDisplayName(node, ctx);
  const isRoot = Boolean(opts?.isTreeRoot);
  let w = nodeWidth(name, isRoot, tier);
  let h = nodeHeight(isRoot, isMain, node.data.isDeceased);
  w = Math.round(w * 1.08) + SEAT_PAD_X * 2;
  h = Math.round(h * 1.06) + SEAT_PAD_Y * 2;
  if (!isRoot && hasCollapsibleChildren(node, ctx)) {
    w += 20;
    h += 6;
  }
  return { w, h, name, tier, isMain };
}

export function verticalStepBetween(
  parent: D3TreeNode,
  child: D3TreeNode,
  parentDepth: number,
  ctx: LayoutMeasureContext | undefined,
) {
  const p = measureDesignSeat(parent, Math.max(0, parentDepth - 1), ctx, {
    isTreeRoot: parent.data.isTreeRoot,
  });
  const c = measureDesignSeat(child, Math.max(0, parentDepth), ctx);
  return p.h / 2 + LINK_GUTTER + c.h / 2;
}

export function siblingGutter(count: number) {
  if (count <= 1) return 32;
  if (count <= 4) return 44;
  if (count <= 8) return 54;
  return 58 + Math.min(72, (count - 8) * 5);
}

export function seatHasCollapseButton(node: D3TreeNode, ctx: LayoutMeasureContext | undefined) {
  return hasCollapsibleChildren(node, ctx);
}