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
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { countCartesianOverlapPairs } from "@/lib/layout-overlap";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";
import { layoutBranchPosterTiers } from "@/lib/poster-tier-layout";
import * as d3 from "d3";

export const POSTER_HORIZONTAL_LAYOUT_VERSION = 5;

/** نطاق منطقي حول الجذر — يظهر محمد/علي/خليفة مع تكبير الجذر (~0.58) وتملأ الفروع خارج الإطار */
const POSTER_MAX_LAYOUT_SPAN = 5_600;

function compressPosterAroundRoot(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  maxSpan: number,
) {
  const hub = positions.get(rootId) ?? { x: 0, y: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of positions.values()) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 1);
  if (span <= maxSpan) return;
  const scale = maxSpan / span;
  for (const [id, p] of positions) {
    positions.set(id, {
      x: hub.x + (p.x - hub.x) * scale,
      y: hub.y + (p.y - hub.y) * scale,
    });
  }
}

/** تسوية خفيفة بدون حلقات inflate التي كانت ترفع الامتداد إلى عشرات آلاف البكسل */
function finalizePosterHorizontalLayout(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  layoutCtx: LayoutMeasureContext | undefined,
) {
  const repack = () => repackCartesianSiblingLayers(displayRoot, positions, branchMap, layoutCtx);

  repack();
  for (let pass = 0; pass < 8; pass++) {
    if (countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap) === 0) break;
    resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: 18 });
    repack();
  }
  compressPosterAroundRoot(positions, displayRoot.id, POSTER_MAX_LAYOUT_SPAN);
  repack();
}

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
  const sideDropY = Math.round(levelGap * 1.05);

  if (ali) {
    const stemAli = mainBranchStemLength(ali, "ali", ctx);
    const aliAnchor: CartesianPoint = { x: moAnchor.x - stemAli, y: sideDropY };
    positions.set(ali.id, aliAnchor);
    branchMains.push({ node: ali, branch: "ali" });
    layoutBranchPosterTiers(ali, "ali", aliAnchor, levelGap, positions, ctx);
  }
  if (khalifa) {
    const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
    const khAnchor: CartesianPoint = { x: moAnchor.x + stemKh, y: sideDropY };
    positions.set(khalifa.id, khAnchor);
    branchMains.push({ node: khalifa, branch: "khalifa" });
    layoutBranchPosterTiers(khalifa, "khalifa", khAnchor, levelGap, positions, ctx);
  }

  allocateMainBranchSectors(
    treeRoot,
    branchMains.filter((b) => b.branch !== "mohammed"),
    positions,
  );
  finalizePosterHorizontalLayout(treeRoot, positions, branchMap, ctx);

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