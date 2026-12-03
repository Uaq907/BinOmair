import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { nodeHeight, nodeWidth, tierForDepth } from "@/lib/tree-node-size";

const BRANCH_GAP_BASE = 54;
const BRANCH_GAP_PER_LEAF = 1.85;

export function countDescendants(node: D3TreeNode): number {
  let n = 1;
  for (const c of node.children ?? []) n += countDescendants(c);
  return n;
}

function collectIds(node: D3TreeNode, acc: string[] = []): string[] {
  acc.push(node.id);
  for (const c of node.children ?? []) collectIds(c, acc);
  return acc;
}

function subtreeBBox(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  pad = 24,
): { minX: number; minY: number; maxX: number; maxY: number; w: number; h: number } | null {
  const ids = collectIds(root);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const walk = (n: D3TreeNode, depth: number) => {
    const p = positions.get(n.id);
    if (p) {
      const tier = tierForDepth(depth, Boolean(n.data.isTreeRoot));
      const isMain = depth === 1;
      const w = nodeWidth(n.name, false, tier);
      const h = nodeHeight(false, isMain, n.data.isDeceased);
      minX = Math.min(minX, p.x - w / 2);
      maxX = Math.max(maxX, p.x + w / 2);
      minY = Math.min(minY, p.y - h / 2);
      maxY = Math.max(maxY, p.y + h / 2);
    }
    for (const c of n.children ?? []) walk(c, depth + 1);
  };
  walk(root, 1);

  if (!Number.isFinite(minX)) return null;
  return {
    minX: minX - pad,
    minY: minY - pad,
    maxX: maxX + pad,
    maxY: maxY + pad,
    w: maxX - minX + pad * 2,
    h: maxY - minY + pad * 2,
  };
}

function shiftSubtreeIds(
  root: D3TreeNode,
  dx: number,
  dy: number,
  positions: Map<string, CartesianPoint>,
) {
  for (const id of collectIds(root)) {
    const p = positions.get(id);
    if (p) positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function branchGapForSubtree(node: D3TreeNode): number {
  const leaves = countDescendants(node);
  return BRANCH_GAP_BASE + Math.sqrt(leaves) * BRANCH_GAP_PER_LEAF;
}

/**
 * يفصل صناديق الفروع الرئيسية (محمد/علي/خليفة) بحسب حجم كل فرع —
 * دون تصغير أو إخفاء العقد.
 */
export function allocateMainBranchSectors(
  treeRoot: D3TreeNode,
  branchMains: { node: D3TreeNode; branch: Exclude<BranchKey, "center"> }[],
  positions: Map<string, CartesianPoint>,
): void {
  if (branchMains.length < 2) return;

  for (let pass = 0; pass < 24; pass++) {
    const boxes = branchMains.map((b) => ({
      ...b,
      box: subtreeBBox(b.node, positions, 40),
      gap: branchGapForSubtree(b.node),
    }));

    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        if (!a.box || !b.box) continue;

        const overlapX = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
        const overlapY = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
        if (overlapX <= 0 && overlapY <= 0) continue;

        const minGap = (a.gap + b.gap) / 2;
        const push =
          Math.max(overlapX > 0 ? overlapX + minGap : 0, overlapY > 0 ? overlapY + minGap : 0) / 2 + 8;

        const shift = (branch: Exclude<BranchKey, "center">) => {
          if (branch === "ali") return { dx: -push, dy: 0 };
          if (branch === "khalifa") return { dx: push, dy: 0 };
          return { dx: 0, dy: -push };
        };

        const sa = shift(a.branch);
        const sb = shift(b.branch);
        shiftSubtreeIds(a.node, sa.dx, sa.dy, positions);
        shiftSubtreeIds(b.node, sb.dx, sb.dy, positions);
        moved = true;
      }
    }
    if (!moved) break;
  }
}