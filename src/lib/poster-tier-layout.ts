import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

const TIER_STEP = 0.94;
const SIDEWAYS_STEP = 1.06;

type Direction = "up" | "left" | "right";

function branchDirection(branch: Exclude<BranchKey, "center">): Direction {
  if (branch === "mohammed") return "up";
  if (branch === "ali") return "left";
  return "right";
}

export function siblingGapForCount(count: number, axis: "h" | "v") {
  const base = axis === "h" ? 54 : 58;
  if (count <= 3) return base;
  return base + Math.min(84, (count - 3) * 6);
}

function siblingGap(count: number, axis: "h" | "v") {
  return siblingGapForCount(count, axis);
}

/** مسافة الجيل التالي تتكيف مع عدد الإخوة وعمق الفرع */
function generationStep(levelGap: number, childCount: number, depthInBranch: number) {
  const crowd = 1 + Math.min(0.22, childCount * 0.018 + depthInBranch * 0.028);
  return levelGap * TIER_STEP * crowd;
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

/** عمود يبدأ أسفل الأب — يمنع تكدّس الابن الوحيد فوق نفس إحداثي الأب */
function placeColumnBelow(
  nodes: D3TreeNode[],
  depthInBranch: number,
  x: number,
  topY: number,
  gap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  let y = topY;
  for (const node of nodes) {
    const { h } = measureLayoutNode(node, depthInBranch, ctx);
    y += h / 2;
    out.set(node.id, { x, y });
    y += h / 2 + gap;
  }
}

/** تعبئة صف كامل بحيث لا يتداخل أي عقدان (حسب العرض الفعلي) */
export function packHorizontalLayer(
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
export function packVerticalLayer(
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

export type LayoutBranchOpts = { skipChildIds?: ReadonlySet<string> };

function layoutUpwardBranch(
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
  opts?: LayoutBranchOpts,
) {
  out.set(branchRoot.id, { ...anchor });

  const placeChildrenOf = (parent: D3TreeNode, depthInBranch: number) => {
    const children = (parent.children ?? []).filter((c) => !opts?.skipChildIds?.has(c.id));
    if (!children.length) return;
    const parentPos = out.get(parent.id) ?? anchor;
    const gap = siblingGap(children.length, "h");
    const y = parentPos.y - generationStep(levelGap, children.length, depthInBranch);
    const cx = parentPos.x;
    placeRowCentered(children, depthInBranch + 1, cx, y, gap, ctx, out);
    packHorizontalLayer(children, depthInBranch + 1, y, gap, ctx, out);
    for (const c of children) placeChildrenOf(c, depthInBranch + 1);
  };

  placeChildrenOf(branchRoot, 0);
}

function layoutSidewaysBranch(
  branchRoot: D3TreeNode,
  direction: "left" | "right",
  anchor: CartesianPoint,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
) {
  const sign = direction === "left" ? -1 : 1;
  out.set(branchRoot.id, { ...anchor });

  const placeChildrenOf = (parent: D3TreeNode, depthInBranch: number) => {
    const children = parent.children ?? [];
    if (!children.length) return;
    const parentPos = out.get(parent.id) ?? anchor;
    const gap = siblingGap(children.length, "v");
    const parentTier = Math.max(0, depthInBranch);
    const { h: parentH } = measureLayoutNode(parent, parentTier, ctx);
    const x =
      parentPos.x +
      sign * generationStep(levelGap, children.length, depthInBranch) * (SIDEWAYS_STEP / TIER_STEP);
    const topY = parentPos.y + parentH / 2 + gap * 0.62;
    placeColumnBelow(children, depthInBranch + 1, x, topY, gap, ctx, out);
    packVerticalLayer(children, depthInBranch + 1, x, gap, ctx, out);
    for (const c of children) placeChildrenOf(c, depthInBranch + 1);
  };

  placeChildrenOf(branchRoot, 0);
}

export function layoutBranchPosterTiers(
  branchRoot: D3TreeNode,
  branch: Exclude<BranchKey, "center">,
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
  ctx?: LayoutMeasureContext,
  branchOpts?: LayoutBranchOpts,
) {
  const direction = branchDirection(branch);
  if (direction === "up") layoutUpwardBranch(branchRoot, anchor, levelGap, ctx, out, branchOpts);
  else layoutSidewaysBranch(branchRoot, direction, anchor, levelGap, ctx, out);
}