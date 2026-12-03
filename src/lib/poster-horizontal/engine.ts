/**
 * العرض الأفقي — محرك v9 Tidy Subtrees فقط.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  applyCartesianToHierarchy,
  layoutExtent,
  type CartesianPoint,
} from "@/lib/ornate-cartesian-layout";
import { layoutPosterTidyV9 } from "@/lib/poster-horizontal/tidy-subtrees";
import * as d3 from "d3";

export const POSTER_HORIZONTAL_LAYOUT_VERSION = 9;

export function layoutPosterHorizontal(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): Map<string, CartesianPoint> {
  return layoutPosterTidyV9(treeRoot, levelGap, ctx, branchMap);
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