import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

const BOX_GAP = 42;
const MAX_ITER = 200;

type Box = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  branch: BranchKey;
};

function depthMap(root: D3TreeNode): Map<string, number> {
  const m = new Map<string, number>();
  const walk = (n: D3TreeNode, d: number) => {
    m.set(n.id, d);
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return m;
}

function findInTree(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findInTree(c, id);
    if (f) return f;
  }
  return null;
}

function collectDescendantIds(node: D3TreeNode, acc: string[] = []): string[] {
  acc.push(node.id);
  for (const c of node.children ?? []) collectDescendantIds(c, acc);
  return acc;
}

function isAncestorOf(displayRoot: D3TreeNode, ancestorId: string, descendantId: string): boolean {
  const start = findInTree(displayRoot, ancestorId);
  if (!start) return false;
  return collectDescendantIds(start).includes(descendantId);
}

function treeDepthToBranchDepth(treeDepth: number, isRoot: boolean): number {
  if (isRoot || treeDepth <= 1) return 0;
  return treeDepth - 1;
}

function buildBoxes(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): Box[] {
  const depths = depthMap(displayRoot);
  const boxes: Box[] = [];

  for (const [id, p] of positions) {
    const node = findInTree(displayRoot, id);
    if (!node) continue;
    const treeDepth = depths.get(id) ?? 0;
    const isRoot = Boolean(node.data.isTreeRoot);
    const branch = branchMap.get(id) ?? (isRoot ? "center" : "mohammed");
    const depthInBranch = treeDepthToBranchDepth(treeDepth, isRoot);
    const { w, h } = measureLayoutNode(node, depthInBranch, ctx, { isTreeRoot: isRoot });
    const pad = treeDepth === 1 && !isRoot ? 6 : 4;
    boxes.push({
      id,
      x: p.x,
      y: p.y,
      w: w + pad * 2,
      h: h + pad * 2,
      branch,
    });
  }
  return boxes;
}

function separatePair(
  a: Box,
  b: Box,
  maxShift = Number.POSITIVE_INFINITY,
): { ax: number; ay: number; bx: number; by: number } | null {
  const overlapX = (a.w + b.w) / 2 + BOX_GAP - Math.abs(a.x - b.x);
  const overlapY = (a.h + b.h) / 2 + BOX_GAP - Math.abs(a.y - b.y);
  if (overlapX <= 0 || overlapY <= 0) return null;

  const bothMohammed = a.branch === "mohammed" && b.branch === "mohammed";
  const bothAli = a.branch === "ali" && b.branch === "ali";
  const bothKhalifa = a.branch === "khalifa" && b.branch === "khalifa";
  const useHorizontal = bothMohammed || (!(bothAli || bothKhalifa) && overlapX < overlapY);

  if (useHorizontal) {
    const push = Math.min(maxShift, overlapX / 2 + 0.35);
    const dir = a.x <= b.x ? -1 : 1;
    return { ax: a.x + push * dir, ay: a.y, bx: b.x - push * dir, by: b.y };
  }
  const push = Math.min(maxShift, overlapY / 2 + 0.35);
  const dir = a.y <= b.y ? -1 : 1;
  return { ax: a.x, ay: a.y + push * dir, bx: b.x, by: b.y - push * dir };
}

function shiftSubtree(
  displayRoot: D3TreeNode,
  rootId: string,
  dx: number,
  dy: number,
  positions: Map<string, CartesianPoint>,
) {
  const root = findInTree(displayRoot, rootId);
  if (!root) return;
  for (const id of collectDescendantIds(root)) {
    const p = positions.get(id);
    if (p) positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

/** تفريق مربعات العقد المتداخلة — يُحرَّك الفرع الفرعي مع العقدة */
export type CollisionResolveOpts = { maxIter?: number; maxShift?: number };

export function resolveLayoutCollisions(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
  opts?: CollisionResolveOpts,
): void {
  const maxIter = Math.min(MAX_ITER, opts?.maxIter ?? MAX_ITER);
  const maxShift = opts?.maxShift ?? Number.POSITIVE_INFINITY;
  let stale = 0;
  for (let iter = 0; iter < maxIter; iter++) {
    const boxes = buildBoxes(displayRoot, positions, ctx, branchMap);
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (isAncestorOf(displayRoot, a.id, b.id) || isAncestorOf(displayRoot, b.id, a.id)) continue;
        const sep = separatePair(a, b, maxShift);
        if (!sep) continue;
        const adx = sep.ax - a.x;
        const ady = sep.ay - a.y;
        const bdx = sep.bx - b.x;
        const bdy = sep.by - b.y;
        shiftSubtree(displayRoot, a.id, adx, ady, positions);
        shiftSubtree(displayRoot, b.id, bdx, bdy, positions);
        moved = true;
      }
    }
    if (!moved) {
      stale++;
      if (stale >= 2) break;
    } else stale = 0;
  }
}