import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

const BOX_GAP = 14;
const MAX_ITER = 140;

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

function separatePair(a: Box, b: Box): { ax: number; ay: number; bx: number; by: number } | null {
  const overlapX = (a.w + b.w) / 2 + BOX_GAP - Math.abs(a.x - b.x);
  const overlapY = (a.h + b.h) / 2 + BOX_GAP - Math.abs(a.y - b.y);
  if (overlapX <= 0 || overlapY <= 0) return null;

  const bothMohammed = a.branch === "mohammed" && b.branch === "mohammed";
  const bothAli = a.branch === "ali" && b.branch === "ali";
  const bothKhalifa = a.branch === "khalifa" && b.branch === "khalifa";
  const useHorizontal = bothMohammed || (!(bothAli || bothKhalifa) && overlapX < overlapY);

  if (useHorizontal) {
    const push = overlapX / 2 + 0.35;
    const dir = a.x <= b.x ? -1 : 1;
    return { ax: a.x + push * dir, ay: a.y, bx: b.x - push * dir, by: b.y };
  }
  const push = overlapY / 2 + 0.35;
  const dir = a.y <= b.y ? -1 : 1;
  return { ax: a.x, ay: a.y + push * dir, bx: b.x, by: b.y - push * dir };
}

/** تفريق مربعات العقد المتداخلة */
export function resolveLayoutCollisions(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): void {
  let boxes = buildBoxes(displayRoot, positions, ctx, branchMap);

  for (let iter = 0; iter < MAX_ITER; iter++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const sep = separatePair(boxes[i], boxes[j]);
        if (!sep) continue;
        boxes[i].x = sep.ax;
        boxes[i].y = sep.ay;
        boxes[j].x = sep.bx;
        boxes[j].y = sep.by;
        moved = true;
      }
    }
    if (!moved) break;
  }

  for (const b of boxes) {
    positions.set(b.id, { x: b.x, y: b.y });
  }
}