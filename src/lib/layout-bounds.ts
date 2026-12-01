import type { D3TreeNode } from "@/lib/tree";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { nodeHeight, nodeWidth, tierForDepth } from "@/lib/tree-node-size";
import { polarToScreen } from "@/lib/tree-layout-styles";

function findNode(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findNode(c, id);
    if (f) return f;
  }
  return null;
}

function depthMap(root: D3TreeNode): Map<string, number> {
  const m = new Map<string, number>();
  const walk = (n: D3TreeNode, d: number) => {
    m.set(n.id, d);
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return m;
}

export type LayoutBounds = { x: number; y: number; width: number; height: number };

export function boundsFromCartesian(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  pad = 48,
  maxDepth?: number,
): LayoutBounds {
  const depths = depthMap(root);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [id, p] of positions) {
    const node = findNode(root, id);
    if (!node) continue;
    const depth = depths.get(id) ?? 0;
    if (maxDepth !== undefined && depth > maxDepth) continue;
    const tier = tierForDepth(depth, Boolean(node.data.isTreeRoot));
    const isRoot = node.data.isTreeRoot;
    const isMain = depth === 1 && !isRoot;
    const w = nodeWidth(node.name, isRoot, tier);
    const h = nodeHeight(isRoot, isMain, node.data.isDeceased);
    minX = Math.min(minX, p.x - w / 2);
    maxX = Math.max(maxX, p.x + w / 2);
    minY = Math.min(minY, p.y - h / 2);
    maxY = Math.max(maxY, p.y + h / 2);
  }

  if (!Number.isFinite(minX)) return { x: -200, y: -200, width: 400, height: 400 };
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

export function boundsFromPolar(
  rootNode: {
    each: (fn: (n: { data: D3TreeNode; x: number; y: number; depth: number }) => void) => void;
  },
  pad = 56,
): LayoutBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  rootNode.each((n) => {
    const { x, y } = polarToScreen(n.x, n.y);
    const tier = tierForDepth(n.depth, Boolean(n.data.data.isTreeRoot));
    const isRoot = n.data.data.isTreeRoot;
    const isMain = n.depth === 1 && !isRoot;
    const w = nodeWidth(n.data.name, isRoot, tier);
    const h = nodeHeight(isRoot, isMain, n.data.data.isDeceased);
    minX = Math.min(minX, x - w / 2);
    maxX = Math.max(maxX, x + w / 2);
    minY = Math.min(minY, y - h / 2);
    maxY = Math.max(maxY, y + h / 2);
  });

  if (!Number.isFinite(minX)) return { x: -200, y: -200, width: 400, height: 400 };
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}