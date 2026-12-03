import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { measureLayoutNode } from "@/lib/layout-node-metrics";
import { countCartesianOverlapPairs } from "@/lib/layout-overlap";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";

export const HUB_CORE_RADIUS = 400;
export const POSTER_MAX_SPAN = 11_200;

export function findMohammedNode(root: D3TreeNode): D3TreeNode | null {
  const kids = root.children ?? [];
  return kids.find((c) => c.data.firstName === "محمد") ?? kids[0] ?? null;
}

export function collectIds(root: D3TreeNode, acc: string[] = []): string[] {
  acc.push(root.id);
  for (const c of root.children ?? []) collectIds(c, acc);
  return acc;
}

export function shiftIds(
  ids: string[],
  dx: number,
  dy: number,
  positions: Map<string, CartesianPoint>,
) {
  for (const id of ids) {
    const p = positions.get(id);
    if (p) positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function findInTree(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const hit = findInTree(c, id);
    if (hit) return hit;
  }
  return null;
}

export function subtreeBox(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  pad = 16,
) {
  const ids = collectIds(root);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const p = positions.get(id);
    if (!p) continue;
    const node = findInTree(root, id);
    const { w, h } = measureLayoutNode(node ?? root, 0, ctx, {
      isTreeRoot: node?.data.isTreeRoot,
    });
    minX = Math.min(minX, p.x - w / 2);
    maxX = Math.max(maxX, p.x + w / 2);
    minY = Math.min(minY, p.y - h / 2);
    maxY = Math.max(maxY, p.y + h / 2);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
}

export function mergeBranchLocal(
  local: Map<string, CartesianPoint>,
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  positions: Map<string, CartesianPoint>,
) {
  const rootLocal = local.get(branchRoot.id) ?? { x: 0, y: 0 };
  const dx = anchor.x - rootLocal.x;
  const dy = anchor.y - rootLocal.y;
  for (const [id, p] of local) {
    positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

export function nudgeAliKhalifaApart(
  ali: D3TreeNode | null,
  khalifa: D3TreeNode | null,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  minGap: number,
) {
  if (!ali || !khalifa) return;
  const aliIds = collectIds(ali);
  const khIds = collectIds(khalifa);
  for (let pass = 0; pass < 4; pass++) {
    const a = subtreeBox(ali, positions, ctx, 6);
    const b = subtreeBox(khalifa, positions, ctx, 6);
    if (!a || !b) break;
    const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    if (overlapX <= 0) break;
    const push = Math.min(64, overlapX * 0.5 + minGap * 0.4);
    shiftIds(aliIds, -push, 0, positions);
    shiftIds(khIds, push, 0, positions);
  }
}

export function compressPreserveHub(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  maxSpan: number = POSTER_MAX_SPAN,
) {
  const hub = positions.get(rootId) ?? { x: 0, y: 0 };
  const maxR = maxSpan / 2;
  let farthest = 0;
  for (const p of positions.values()) {
    farthest = Math.max(farthest, Math.hypot(p.x - hub.x, p.y - hub.y));
  }
  if (farthest <= maxR) return;
  const tail = (maxR - HUB_CORE_RADIUS) / Math.max(farthest - HUB_CORE_RADIUS, 1);
  for (const [id, p] of positions) {
    const dx = p.x - hub.x;
    const dy = p.y - hub.y;
    const d = Math.hypot(dx, dy);
    if (d <= HUB_CORE_RADIUS || d < 1) continue;
    const nd = HUB_CORE_RADIUS + (d - HUB_CORE_RADIUS) * tail;
    const k = nd / d;
    positions.set(id, { x: hub.x + dx * k, y: hub.y + dy * k });
  }
}

export function finalizeNoOverlap(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  ctx: LayoutMeasureContext | undefined,
) {
  const repack = () => repackCartesianSiblingLayers(displayRoot, positions, branchMap, ctx);
  const gapPad = 8;

  repack();
  for (let pass = 0; pass < 16; pass++) {
    if (countCartesianOverlapPairs(displayRoot, positions, ctx, branchMap, gapPad) === 0) break;
    resolveLayoutCollisions(displayRoot, positions, ctx, branchMap, {
      maxIter: 22,
      maxShift: 14,
    });
    repack();
  }
  compressPreserveHub(positions, displayRoot.id);
  repack();
  for (let pass = 0; pass < 10; pass++) {
    if (countCartesianOverlapPairs(displayRoot, positions, ctx, branchMap, gapPad) === 0) break;
    resolveLayoutCollisions(displayRoot, positions, ctx, branchMap, { maxIter: 16, maxShift: 12 });
    repack();
  }
}