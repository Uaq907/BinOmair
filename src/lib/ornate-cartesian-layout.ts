import * as d3 from "d3";
import type * as d3h from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";
import { nodeWidth, tierForDepth } from "@/lib/tree-node-size";

export type CartesianPoint = { x: number; y: number };

type Axis = {
  dx: number;
  dy: number;
};

const BRANCH_AXIS: Record<Exclude<BranchKey, "center">, Axis> = {
  mohammed: { dx: 0, dy: -1 },
  ali: { dx: -1, dy: 0 },
  khalifa: { dx: 1, dy: 0 },
};

function tierOf(node: D3TreeNode, depth: number) {
  return tierForDepth(depth, Boolean(node.data.isTreeRoot));
}

function collectIds(node: D3TreeNode, acc: string[] = []) {
  acc.push(node.id);
  for (const c of node.children ?? []) collectIds(c, acc);
  return acc;
}

function shiftSubtree(root: D3TreeNode, dx: number, dy: number, pos: Map<string, CartesianPoint>) {
  for (const id of collectIds(root)) {
    const p = pos.get(id);
    if (p) pos.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function subtreeBBox(node: D3TreeNode, pos: Map<string, CartesianPoint>, pad = 52) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const id of collectIds(node)) {
    const p = pos.get(id);
    if (!p) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

function layoutBranchTree(
  branchRoot: D3TreeNode,
  axis: Axis,
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
) {
  const hierarchy = d3.hierarchy(branchRoot, (d) => d.children);
  const tree = d3
    .tree<D3TreeNode>()
    .nodeSize([24, levelGap])
    .separation((a, b) => {
      const ta = tierOf(a.data, a.depth);
      const tb = tierOf(b.data, b.depth);
      const wa = nodeWidth(a.data.name, false, ta);
      const wb = nodeWidth(b.data.name, false, tb);
      const unit = 16;
      return (wa + wb) / 2 / unit + 0.55;
    });

  tree(hierarchy);

  hierarchy.each((n) => {
    const pt = n as d3h.HierarchyPointNode<D3TreeNode>;
    const localX = pt.x;
    const localY = pt.y;
    let x: number;
    let y: number;
    if (axis.dy === -1) {
      x = anchor.x + localX;
      y = anchor.y - localY;
    } else if (axis.dx === -1) {
      x = anchor.x - localY;
      y = anchor.y + localX;
    } else {
      x = anchor.x + localY;
      y = anchor.y + localX;
    }
    out.set(n.data.id, { x, y });
  });
}

/** توزيع هندسي ثلاثي الفروع مع خوارزمية d3.tree لمنع تداخل الإخوة */
export function layoutOrnateCartesian(
  treeRoot: D3TreeNode,
  levelGap: number,
  _siblingGap: number,
): Map<string, CartesianPoint> {
  const out = new Map<string, CartesianPoint>();
  out.set(treeRoot.id, { x: 0, y: 0 });

  const mains = treeRoot.children ?? [];
  const stem = levelGap * 1.05;
  const branchOrder: Exclude<BranchKey, "center">[] = ["mohammed", "ali", "khalifa"];
  const branchMains: { node: D3TreeNode; branch: Exclude<BranchKey, "center"> }[] = [];
  for (let i = 0; i < mains.length; i++) {
    const main = mains[i];
    const guessed = branchForFirstName(main.data.firstName);
    const branch: Exclude<BranchKey, "center"> =
      guessed === "mohammed" || guessed === "ali" || guessed === "khalifa"
        ? guessed
        : branchOrder[Math.min(i, branchOrder.length - 1)];
    const axis = BRANCH_AXIS[branch];
    const anchor = { x: axis.dx * stem, y: axis.dy * stem };
    branchMains.push({ node: main, branch });
    layoutBranchTree(main, axis, anchor, levelGap, out);
  }

  if (branchMains.length > 1) {
    for (let pass = 0; pass < 6; pass++) {
      const boxes = branchMains.map((b) => ({
        ...b,
        box: subtreeBBox(b.node, out, 56),
      }));
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (!a.box || !b.box) continue;
          const ox = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
          const oy = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
          if (ox <= 0 || oy <= 0) continue;
          const push = ox / 2 + 12;
          shiftSubtree(a.node, a.branch === "ali" ? -push : a.branch === "khalifa" ? push : 0, a.branch === "mohammed" ? -push : 0, out);
          shiftSubtree(b.node, b.branch === "ali" ? -push : b.branch === "khalifa" ? push : 0, b.branch === "mohammed" ? -push : 0, out);
        }
      }
    }
  }

  return out;
}

export function applyCartesianToHierarchy(
  hierarchy: d3h.HierarchyNode<D3TreeNode>,
  positions: Map<string, CartesianPoint>,
): d3h.HierarchyPointNode<D3TreeNode> {
  const root = hierarchy as d3h.HierarchyPointNode<D3TreeNode>;
  root.each((n) => {
    const p = positions.get(n.data.id);
    const pt = n as d3h.HierarchyPointNode<D3TreeNode>;
    if (p) {
      pt.x = p.x;
      pt.y = p.y;
    }
  });
  return root;
}

export function layoutExtent(positions: Map<string, CartesianPoint>) {
  let maxR = 140;
  for (const p of positions.values()) {
    maxR = Math.max(maxR, Math.hypot(p.x, p.y) + 100);
  }
  return maxR;
}

export function branchAxisFor(id: string, branchMap: Map<string, BranchKey>) {
  const key = branchMap.get(id) ?? "mohammed";
  if (key === "center" || key === "mohammed") return { ...BRANCH_AXIS.mohammed, perpX: 1, perpY: 0 };
  if (key === "ali") return { ...BRANCH_AXIS.ali, perpX: 0, perpY: 1 };
  return { ...BRANCH_AXIS.khalifa, perpX: 0, perpY: 1 };
}