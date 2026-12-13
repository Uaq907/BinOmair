/**
 * تخطيط من الصفر: كل فرع يحجز عرضاً = مجموع مقاعد أبنائه (بلا تداخل أفقي).
 * الأب فوق أبنائه مباشرة — ربط أب→ابن فقط.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureDesignSeat, siblingGutter, verticalStepBetween } from "@/lib/design-lab/metrics";
import { findMohammedNode } from "@/lib/poster-horizontal/layout-shared";

function boundsOf(
  node: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext,
  depth: number,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const point = positions.get(node.id) ?? { x: 0, y: 0 };
  const seat = measureDesignSeat(node, Math.max(0, depth - 1), ctx, {
    isTreeRoot: node.data.isTreeRoot,
  });
  let minX = point.x - seat.w / 2;
  let maxX = point.x + seat.w / 2;
  let minY = point.y - seat.h / 2;
  let maxY = point.y + seat.h / 2;
  for (const child of node.children ?? []) {
    const box = boundsOf(child, positions, ctx, depth + 1);
    minX = Math.min(minX, box.minX);
    maxX = Math.max(maxX, box.maxX);
    minY = Math.min(minY, box.minY);
    maxY = Math.max(maxY, box.maxY);
  }
  return { minX, maxX, minY, maxY };
}

function bboxOfSubtree(
  subRoot: D3TreeNode,
  local: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext,
) {
  const box = boundsOf(subRoot, local, ctx, 0);
  if (!Number.isFinite(box.minX)) return { w: 0, h: 0 };
  return { w: box.maxX - box.minX, h: box.maxY - box.minY };
}

function mergeAt(
  local: Map<string, CartesianPoint>,
  subRoot: D3TreeNode,
  anchor: CartesianPoint,
  into: Map<string, CartesianPoint>,
) {
  const at = local.get(subRoot.id) ?? { x: 0, y: 0 };
  const dx = anchor.x - at.x;
  const dy = anchor.y - at.y;
  for (const [id, p] of local) into.set(id, { x: p.x + dx, y: p.y + dy });
}

type SeatBlock = {
  node: D3TreeNode;
  width: number;
  /** منتصف الكتلة بالنسبة لحافتها اليسرى */
  anchorX: number;
  /** الحافة اليسرى داخل الأب */
  left: number;
  children: SeatBlock[];
  depth: number;
};

function buildBlock(
  node: D3TreeNode,
  depth: number,
  ctx: LayoutMeasureContext,
  skipChildIds?: Set<string>,
): SeatBlock {
  const children = (node.children ?? []).filter((c) => !skipChildIds?.has(c.id));
  const self = measureDesignSeat(node, Math.max(0, depth - 1), ctx, {
    isTreeRoot: node.data.isTreeRoot,
  });

  if (!children.length) {
    const w = Math.max(self.w, 48);
    return { node, width: w, anchorX: w / 2, left: 0, children: [], depth };
  }

  const gap = siblingGutter(children.length);
  const childBlocks = children.map((c) => buildBlock(c, depth + 1, ctx, skipChildIds));
  const innerSpan = childBlocks.reduce((sum, b, i) => sum + b.width + (i > 0 ? gap : 0), 0);
  const width = Math.max(self.w, innerSpan);
  const innerStart = (width - innerSpan) / 2;
  let cursor = innerStart;
  const placed: SeatBlock[] = [];
  for (const block of childBlocks) {
    placed.push({ ...block, left: cursor });
    cursor += block.width + gap;
  }
  return {
    node,
    width,
    anchorX: width / 2,
    left: 0,
    children: placed,
    depth,
  };
}

function assignPositions(
  block: SeatBlock,
  leftX: number,
  y: number,
  ctx: LayoutMeasureContext,
  positions: Map<string, CartesianPoint>,
) {
  positions.set(block.node.id, { x: leftX + block.anchorX, y });

  if (!block.children.length) return;

  const childY =
    y +
    verticalStepBetween(
      block.node,
      block.children[0]!.node,
      block.depth,
      ctx,
    );

  for (const child of block.children) {
    assignPositions(child, leftX + child.left, childY, ctx, positions);
  }
}

function centerOnRoot(root: D3TreeNode, positions: Map<string, CartesianPoint>) {
  const hub = positions.get(root.id);
  if (!hub) return;
  const dx = -hub.x;
  const dy = -hub.y;
  for (const [id, p] of positions) {
    positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function layoutBranch(
  branchRoot: D3TreeNode,
  depth: number,
  ctx: LayoutMeasureContext,
  skipChildIds?: Set<string>,
): Map<string, CartesianPoint> {
  const block = buildBlock(branchRoot, depth, ctx, skipChildIds);
  const positions = new Map<string, CartesianPoint>();
  assignPositions(block, -block.anchorX, 0, ctx, positions);
  centerOnRoot(branchRoot, positions);
  return positions;
}

export function layoutDesignLabSeats(
  displayRoot: D3TreeNode,
  _branchMap: Map<string, BranchKey>,
  collapsed: Set<string> = new Set(),
): Map<string, CartesianPoint> {
  const ctx: LayoutMeasureContext = {
    filteredRoot: displayRoot,
    collapsed,
    designLab: true,
  };

  const positions = new Map<string, CartesianPoint>();
  const mohammed = findMohammedNode(displayRoot);

  if (!mohammed) {
    const single = layoutBranch(displayRoot, 0, ctx);
    for (const [id, p] of single) positions.set(id, p);
    return positions;
  }

  positions.set(displayRoot.id, { x: 0, y: 0 });

  const ali = mohammed.children?.find((c) => c.data.firstName === "علي") ?? null;
  const khalifa = mohammed.children?.find((c) => c.data.firstName === "خليفة") ?? null;
  const skipMain = new Set<string>();
  if (ali) skipMain.add(ali.id);
  if (khalifa) skipMain.add(khalifa.id);

  const moLocal = layoutBranch(mohammed, 1, ctx, skipMain);
  const mohammedY =
    verticalStepBetween(displayRoot, mohammed, 0, ctx) +
    measureDesignSeat(displayRoot, 0, ctx, { isTreeRoot: true }).h * 0.12;
  mergeAt(moLocal, mohammed, { x: 0, y: mohammedY }, positions);

  const branchChild = ali ?? khalifa;
  const branchBaseY = branchChild
    ? mohammedY + verticalStepBetween(mohammed, branchChild, 1, ctx)
    : mohammedY;

  const lane = 420;
  if (ali) {
    const aliLocal = layoutBranch(ali, 2, ctx);
    const box = bboxOfSubtree(ali, aliLocal, ctx);
    mergeAt(aliLocal, ali, { x: -(box.w / 2 + lane), y: branchBaseY }, positions);
  }
  if (khalifa) {
    const khLocal = layoutBranch(khalifa, 2, ctx);
    const box = bboxOfSubtree(khalifa, khLocal, ctx);
    mergeAt(khLocal, khalifa, { x: box.w / 2 + lane, y: branchBaseY }, positions);
  }

  centerOnRoot(displayRoot, positions);
  return positions;
}