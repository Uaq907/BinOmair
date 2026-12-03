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
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { countCartesianOverlapPairs } from "@/lib/layout-overlap";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";
import { layoutBranchPosterTiers } from "@/lib/poster-tier-layout";
import * as d3 from "d3";

export const POSTER_HORIZONTAL_LAYOUT_VERSION = 7;

/** حجم «قلب الملصق» ثابت — لا يُضغط مع الفروع البعيدة */
const POSTER_HUB_CORE_RADIUS = 360;
/** امتداد الفروع خارج الإطار دون كبس الجذع الرئيسي */
const POSTER_MAX_LAYOUT_SPAN = 9_200;

/** يضغط الأجيال البعيدة فقط ويبقي بن عمير/محمد/علي/خليفة بمسافات الملصق */
function compressPosterPreserveHub(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  maxSpan: number,
) {
  const hub = positions.get(rootId) ?? { x: 0, y: 0 };
  const maxRadius = maxSpan / 2;
  let farthest = 0;
  for (const p of positions.values()) {
    farthest = Math.max(farthest, Math.hypot(p.x - hub.x, p.y - hub.y));
  }
  if (farthest <= maxRadius) return;
  const tailScale = (maxRadius - POSTER_HUB_CORE_RADIUS) / Math.max(farthest - POSTER_HUB_CORE_RADIUS, 1);
  for (const [id, p] of positions) {
    const dx = p.x - hub.x;
    const dy = p.y - hub.y;
    const d = Math.hypot(dx, dy);
    if (d <= POSTER_HUB_CORE_RADIUS || d < 1) continue;
    const nd = POSTER_HUB_CORE_RADIUS + (d - POSTER_HUB_CORE_RADIUS) * tailScale;
    const k = nd / d;
    positions.set(id, { x: hub.x + dx * k, y: hub.y + dy * k });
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
  for (let pass = 0; pass < 14; pass++) {
    const n = countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap);
    if (n === 0) break;
    resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: 22, maxShift: 28 });
    repack();
  }
  compressPosterPreserveHub(positions, displayRoot.id, POSTER_MAX_LAYOUT_SPAN);
  repack();
  for (let pass = 0; pass < 6; pass++) {
    if (countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap) === 0) break;
    resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: 16, maxShift: 22 });
    repack();
  }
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

  const sideDropY = Math.round(levelGap * 0.88);
  const sideReach = (stem: number) => stem + levelGap * 0.52;

  if (ali) {
    const stemAli = mainBranchStemLength(ali, "ali", ctx);
    const aliAnchor: CartesianPoint = { x: moAnchor.x - sideReach(stemAli), y: sideDropY };
    positions.set(ali.id, aliAnchor);
    layoutBranchPosterTiers(ali, "ali", aliAnchor, levelGap, positions, ctx);
  }
  if (khalifa) {
    const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
    const khAnchor: CartesianPoint = { x: moAnchor.x + sideReach(stemKh), y: sideDropY };
    positions.set(khalifa.id, khAnchor);
    layoutBranchPosterTiers(khalifa, "khalifa", khAnchor, levelGap, positions, ctx);
  }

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