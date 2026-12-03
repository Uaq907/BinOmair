/**
 * نقطة دخول العرض الأفقي — التخطيط في reference-layout (v8).
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  applyCartesianToHierarchy,
  layoutExtent,
  type CartesianPoint,
} from "@/lib/ornate-cartesian-layout";
import { layoutPosterReference } from "@/lib/poster-horizontal/reference-layout";
import * as d3 from "d3";

export const POSTER_HORIZONTAL_LAYOUT_VERSION = 8;

/** تخطيط ملصق ثلاثة فروع — إحداثيات لكل شخص */
export function layoutPosterHorizontal(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): Map<string, CartesianPoint> {
  return layoutPosterReference(treeRoot, levelGap, ctx, branchMap);
}

export function layoutPosterHorizontalHierarchy(
  displayRoot: D3TreeNode,
  levelGap: number,
  layoutCtx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
) {
  const hierarchy = d3.hierarchy(displayRoot, (d) => d.children);
  const positions = layoutPosterHorizontal(displayRoot, levelGap, layoutCtx, branchMap);
  const rootNode = applyCartesianToHierarchy(hierarchy, positions);
  return { hierarchy, rootNode, positions, extent: layoutExtent(positions) };
}