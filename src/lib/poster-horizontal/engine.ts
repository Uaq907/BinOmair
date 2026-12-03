/**
 * محرك العرض الأفقي (ملصق مرجعي) — بديل كامل لتخطيط ornate-cartesian القديم.
 * v2 — محمد للأعلى، علي/خليفة للجانبين والأسفل، الجذر في المركز.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  applyCartesianToHierarchy,
  layoutExtent,
  type CartesianPoint,
} from "@/lib/ornate-cartesian-layout";
import { allocateMainBranchSectors } from "@/lib/branch-allocation";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { finalizeCartesianLayout } from "@/lib/layout-overlap";
import { layoutBranchPosterTiers } from "@/lib/poster-tier-layout";
import * as d3 from "d3";

export const POSTER_HORIZONTAL_LAYOUT_VERSION = 2;

function findMohammedNode(root: D3TreeNode): D3TreeNode | null {
  const kids = root.children ?? [];
  if (kids.length === 1 && kids[0].data.firstName === "محمد") return kids[0];
  return kids.find((c) => c.data.firstName === "محمد") ?? kids[0] ?? null;
}

/** تخطيط ملصق ثلاثة فروع — إحداثيات حقيقية لكل شخص */
export function layoutPosterHorizontal(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): Map<string, CartesianPoint> {
  const positions = new Map<string, CartesianPoint>();
  positions.set(treeRoot.id, { x: 0, y: 0 });

  const mohammed = findMohammedNode(treeRoot);
  if (!mohammed) return positions;

  const stemMo = mainBranchStemLength(mohammed, "mohammed", ctx);
  const moAnchor: CartesianPoint = { x: 0, y: -stemMo };
  positions.set(mohammed.id, moAnchor);

  const ali = mohammed.children?.find((c) => c.data.firstName === "علي");
  const khalifa = mohammed.children?.find((c) => c.data.firstName === "خليفة");
  const skip = new Set<string>();
  if (ali) skip.add(ali.id);
  if (khalifa) skip.add(khalifa.id);

  layoutBranchPosterTiers(mohammed, "mohammed", moAnchor, levelGap, positions, ctx, { skipChildIds: skip });

  const branchMains: { node: D3TreeNode; branch: Exclude<BranchKey, "center"> }[] = [
    { node: mohammed, branch: "mohammed" },
  ];
  const branchDrop = Math.round(levelGap * 0.78);

  if (ali) {
    const stemAli = mainBranchStemLength(ali, "ali", ctx);
    const aliAnchor: CartesianPoint = { x: moAnchor.x - stemAli, y: moAnchor.y + branchDrop };
    positions.set(ali.id, aliAnchor);
    branchMains.push({ node: ali, branch: "ali" });
    layoutBranchPosterTiers(ali, "ali", aliAnchor, levelGap, positions, ctx);
  }
  if (khalifa) {
    const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
    const khAnchor: CartesianPoint = { x: moAnchor.x + stemKh, y: moAnchor.y + branchDrop };
    positions.set(khalifa.id, khAnchor);
    branchMains.push({ node: khalifa, branch: "khalifa" });
    layoutBranchPosterTiers(khalifa, "khalifa", khAnchor, levelGap, positions, ctx);
  }

  allocateMainBranchSectors(treeRoot, branchMains, positions);
  finalizeCartesianLayout("cartesian", treeRoot, positions, branchMap, ctx, null, {
    fast: true,
    skipViewportCompress: true,
  });

  return positions;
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