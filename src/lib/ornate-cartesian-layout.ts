import type * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";

export type CartesianPoint = { x: number; y: number };

type Axis = {
  /** اتجاه نمو الجيل بعيداً عن المركز */
  dx: number;
  dy: number;
  /** محور توزيع الإخوة أفقياً (عمودي على dx,dy) */
  perpX: number;
  perpY: number;
};

const BRANCH_AXIS: Record<Exclude<BranchKey, "center">, Axis> = {
  mohammed: { dx: 0, dy: -1, perpX: 1, perpY: 0 },
  ali: { dx: -1, dy: 0, perpX: 0, perpY: 1 },
  khalifa: { dx: 1, dy: 0, perpX: 0, perpY: 1 },
};

export function estimateLabelWidth(name: string, tier: "main" | "normal" = "normal") {
  const pad = tier === "main" ? 36 : 28;
  return Math.min(196, Math.max(52, name.length * 10 + pad));
}

function layoutSubtree(
  node: D3TreeNode,
  px: number,
  py: number,
  axis: Axis,
  levelGap: number,
  siblingGap: number,
  depth: number,
  out: Map<string, CartesianPoint>,
) {
  out.set(node.id, { x: px, y: py });
  const kids = node.children ?? [];
  if (!kids.length) return;

  const childTier = depth === 0 ? "main" : "normal";
  const widths = kids.map((k) => estimateLabelWidth(k.name, childTier));
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, kids.length - 1) * siblingGap;

  let cursor = -totalW / 2;
  for (let i = 0; i < kids.length; i++) {
    const w = widths[i];
    const centerOffset = cursor + w / 2;
    const nx = px + axis.dx * levelGap + axis.perpX * centerOffset;
    const ny = py + axis.dy * levelGap + axis.perpY * centerOffset;
    layoutSubtree(kids[i], nx, ny, axis, levelGap, siblingGap, depth + 1, out);
    cursor += w + siblingGap;
  }
}

function bboxOf(ids: string[], pos: Map<string, CartesianPoint>, pad = 40) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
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

/** توزيع هندسي: إخوة على صف أفقي، أجيال منتظمة، ثلاثة اتجاهات من المركز */
export function layoutOrnateCartesian(
  treeRoot: D3TreeNode,
  levelGap: number,
  siblingGap: number,
): Map<string, CartesianPoint> {
  const out = new Map<string, CartesianPoint>();
  out.set(treeRoot.id, { x: 0, y: 0 });

  const mains = treeRoot.children ?? [];
  const stem = levelGap;

  const branchOrder: Exclude<BranchKey, "center">[] = ["mohammed", "ali", "khalifa"];
  const mainNodes: { node: D3TreeNode; branch: Exclude<BranchKey, "center"> }[] = [];
  for (let i = 0; i < mains.length; i++) {
    const main = mains[i];
    const guessed = branchForFirstName(main.data.firstName);
    const branch: Exclude<BranchKey, "center"> =
      guessed === "mohammed" || guessed === "ali" || guessed === "khalifa"
        ? guessed
        : branchOrder[Math.min(i, branchOrder.length - 1)];
    const axis = BRANCH_AXIS[branch];
    const ax = axis.dx * stem;
    const ay = axis.dy * stem;
    mainNodes.push({ node: main, branch });
    layoutSubtree(main, ax, ay, axis, levelGap, siblingGap, 0, out);
  }

  if (mainNodes.length > 1) {
    const boxes = mainNodes.map(({ node, branch }) => ({
      branch,
      box: bboxOf(collectIds(node), out),
      node,
    }));
    const pushApart = (a: (typeof boxes)[0], b: (typeof boxes)[0], gap: number) => {
      if (!a.box || !b.box) return;
      const overlapX = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
      const overlapY = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
      if (overlapX > 0 && overlapY > 0) {
        const sx = a.branch === "ali" ? -gap : a.branch === "khalifa" ? gap : 0;
        const sy = a.branch === "mohammed" ? -gap : 0;
        shiftSubtree(a.node, sx, sy, out);
        const ssx = b.branch === "ali" ? -gap : b.branch === "khalifa" ? gap : 0;
        const ssy = b.branch === "mohammed" ? -gap : 0;
        shiftSubtree(b.node, ssx, ssy, out);
      }
    };
    for (let pass = 0; pass < 4; pass++) {
      for (const b of boxes) {
        b.box = bboxOf(collectIds(b.node), out);
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          pushApart(boxes[i], boxes[j], 32 + pass * 8);
        }
      }
    }
  }

  return out;
}

export function applyCartesianToHierarchy(
  hierarchy: d3.HierarchyNode<D3TreeNode>,
  positions: Map<string, CartesianPoint>,
): d3.HierarchyPointNode<D3TreeNode> {
  const root = hierarchy as d3.HierarchyPointNode<D3TreeNode>;
  root.each((n) => {
    const p = positions.get(n.data.id);
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    if (p) {
      pt.x = p.x;
      pt.y = p.y;
    }
  });
  return root;
}

export function layoutExtent(positions: Map<string, CartesianPoint>) {
  let maxR = 120;
  for (const p of positions.values()) {
    maxR = Math.max(maxR, Math.hypot(p.x, p.y) + 80);
  }
  return maxR;
}

export function branchAxisFor(id: string, branchMap: Map<string, BranchKey>): Axis {
  const key = branchMap.get(id) ?? "mohammed";
  if (key === "center" || key === "mohammed") return BRANCH_AXIS.mohammed;
  return BRANCH_AXIS[key];
}