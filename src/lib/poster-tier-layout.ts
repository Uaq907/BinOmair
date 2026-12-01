import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

const TIER_STEP = 1.1;

type Direction = "up" | "left" | "right";

function branchDirection(branch: Exclude<BranchKey, "center">): Direction {
  if (branch === "mohammed") return "up";
  if (branch === "ali") return "left";
  return "right";
}

function siblingGap(count: number, axis: "h" | "v") {
  const base = axis === "h" ? 36 : 38;
  if (count <= 3) return base;
  return base + Math.min(28, (count - 3) * 3);
}

function tierStepMul(layerCount: number) {
  if (layerCount <= 4) return TIER_STEP;
  return TIER_STEP + Math.min(0.42, (layerCount - 4) * 0.035);
}

function parentMap(root: D3TreeNode): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (n: D3TreeNode, parentId: string | null) => {
    if (parentId) map.set(n.id, parentId);
    for (const c of n.children ?? []) walk(c, n.id);
  };
  walk(root, null);
  return map;
}

function nodesAtDepth(root: D3TreeNode, depth: number): D3TreeNode[] {
  const out: D3TreeNode[] = [];
  const walk = (n: D3TreeNode, d: number) => {
    if (d === depth) {
      out.push(n);
      return;
    }
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return out;
}

function maxDepthUnder(root: D3TreeNode): number {
  let max = 0;
  const walk = (n: D3TreeNode, d: number) => {
    max = Math.max(max, d);
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return max;
}

function groupByParent(nodes: D3TreeNode[], parents: Map<string, string>, fallback: string) {
  const groups = new Map<string, D3TreeNode[]>();
  for (const n of nodes) {
    const pid = parents.get(n.id) ?? fallback;
    const list = groups.get(pid) ?? [];
    list.push(n);
    groups.set(pid, list);
  }
  return groups;
}

function placeRowCentered(
  nodes: D3TreeNode[],
  depthInBranch: number,
  cx: number,
  y: number,
  gap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  const sizes = nodes.map((n) => measureLayoutNode(n, depthInBranch, ctx));
  const totalW = sizes.reduce((sum, s, i) => sum + s.w + (i > 0 ? gap : 0), 0);
  let x = cx - totalW / 2;
  for (let i = 0; i < nodes.length; i++) {
    x += sizes[i].w / 2;
    out.set(nodes[i].id, { x, y });
    x += sizes[i].w / 2 + gap;
  }
}

function placeColumnCentered(
  nodes: D3TreeNode[],
  depthInBranch: number,
  x: number,
  cy: number,
  gap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  const sizes = nodes.map((n) => measureLayoutNode(n, depthInBranch, ctx));
  const totalH = sizes.reduce((sum, s, i) => sum + s.h + (i > 0 ? gap : 0), 0);
  let y = cy - totalH / 2;
  for (let i = 0; i < nodes.length; i++) {
    y += sizes[i].h / 2;
    out.set(nodes[i].id, { x, y });
    y += sizes[i].h / 2 + gap;
  }
}

/** تعبئة صف كامل بحيث لا يتداخل أي عقدان (حسب العرض الفعلي) */
function packHorizontalLayer(
  nodes: D3TreeNode[],
  depthInBranch: number,
  fixedY: number,
  gap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  if (!nodes.length) return;
  type Item = { node: D3TreeNode; w: number; x: number };
  const items: Item[] = nodes
    .map((node) => {
      const { w } = measureLayoutNode(node, depthInBranch, ctx);
      return { node, w, x: out.get(node.id)?.x ?? 0 };
    })
    .sort((a, b) => a.x - b.x);

  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1];
    const cur = items[i];
    const minX = prev.x + (prev.w + cur.w) / 2 + gap;
    if (cur.x < minX) cur.x = minX;
  }
  for (let i = items.length - 2; i >= 0; i--) {
    const next = items[i + 1];
    const cur = items[i];
    const maxX = next.x - (next.w + cur.w) / 2 - gap;
    if (cur.x > maxX) cur.x = maxX;
  }

  for (const it of items) {
    out.set(it.node.id, { x: it.x, y: fixedY });
  }
}

/** تعبئة عمود كامل دون تداخل عمودي */
function packVerticalLayer(
  nodes: D3TreeNode[],
  depthInBranch: number,
  fixedX: number,
  gap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  if (!nodes.length) return;
  type Item = { node: D3TreeNode; h: number; y: number };
  const items: Item[] = nodes
    .map((node) => {
      const { h } = measureLayoutNode(node, depthInBranch, ctx);
      return { node, h, y: out.get(node.id)?.y ?? 0 };
    })
    .sort((a, b) => a.y - b.y);

  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1];
    const cur = items[i];
    const minY = prev.y + (prev.h + cur.h) / 2 + gap;
    if (cur.y < minY) cur.y = minY;
  }
  for (let i = items.length - 2; i >= 0; i--) {
    const next = items[i + 1];
    const cur = items[i];
    const maxY = next.y - (next.h + cur.h) / 2 - gap;
    if (cur.y > maxY) cur.y = maxY;
  }

  for (const it of items) {
    out.set(it.node.id, { x: fixedX, y: it.y });
  }
}

function layoutUpwardBranch(
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  const parents = parentMap(branchRoot);
  const maxD = maxDepthUnder(branchRoot);
  out.set(branchRoot.id, { ...anchor });

  for (let d = 1; d <= maxD; d++) {
    const layer = nodesAtDepth(branchRoot, d);
    if (!layer.length) continue;
    const gap = siblingGap(layer.length, "h");
    const step = tierStepMul(layer.length);
    const y = anchor.y - d * levelGap * step;
    const groups = groupByParent(layer, parents, branchRoot.id);
    const sorted = [...groups.entries()].sort(
      (a, b) => (out.get(a[0])?.x ?? anchor.x) - (out.get(b[0])?.x ?? anchor.x),
    );
    for (const [pid, children] of sorted) {
      const cx = out.get(pid)?.x ?? anchor.x;
      placeRowCentered(children, d, cx, y, gap, ctx, out);
    }
    packHorizontalLayer(layer, d, y, gap, ctx, out);
  }
}

function layoutSidewaysBranch(
  branchRoot: D3TreeNode,
  direction: "left" | "right",
  anchor: CartesianPoint,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  const parents = parentMap(branchRoot);
  const maxD = maxDepthUnder(branchRoot);
  const sign = direction === "left" ? -1 : 1;
  out.set(branchRoot.id, { ...anchor });

  for (let d = 1; d <= maxD; d++) {
    const layer = nodesAtDepth(branchRoot, d);
    if (!layer.length) continue;
    const gap = siblingGap(layer.length, "v");
    const step = tierStepMul(layer.length);
    const x = anchor.x + sign * d * levelGap * step;
    const groups = groupByParent(layer, parents, branchRoot.id);
    const sorted = [...groups.entries()].sort(
      (a, b) => (out.get(a[0])?.y ?? anchor.y) - (out.get(b[0])?.y ?? anchor.y),
    );
    for (const [pid, children] of sorted) {
      const cy = out.get(pid)?.y ?? anchor.y;
      placeColumnCentered(children, d, x, cy, gap, ctx, out);
    }
    packVerticalLayer(layer, d, x, gap, ctx, out);
  }
}

export function layoutBranchPosterTiers(
  branchRoot: D3TreeNode,
  branch: Exclude<BranchKey, "center">,
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
  ctx?: LayoutMeasureContext,
) {
  const direction = branchDirection(branch);
  if (direction === "up") layoutUpwardBranch(branchRoot, anchor, levelGap, ctx, out);
  else layoutSidewaysBranch(branchRoot, direction, anchor, levelGap, ctx, out);
}