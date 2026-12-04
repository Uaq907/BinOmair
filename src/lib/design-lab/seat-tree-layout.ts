/**
 * تخطيط من الصفر: كل فرع يحجز عرضاً = مجموع مقاعد أبنائه (بلا تداخل أفقي).
 * الأب فوق أبنائه مباشرة — ربط أب→ابن فقط.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { countCartesianOverlapPairs } from "@/lib/layout-overlap";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { measureDesignSeat, siblingGutter, verticalStepBetween } from "@/lib/design-lab/metrics";
import { findMohammedNode } from "@/lib/poster-horizontal/layout-shared";

function collectIds(node: D3TreeNode, acc: string[] = []): string[] {
  acc.push(node.id);
  for (const c of node.children ?? []) collectIds(c, acc);
  return acc;
}

function bboxOfSubtree(
  subRoot: D3TreeNode,
  local: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext,
) {
  const ids = collectIds(subRoot);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const p = local.get(id);
    if (!p) continue;
    const n = id === subRoot.id ? subRoot : undefined;
    const d = id === subRoot.id ? subRoot : subRoot;
    const depth = 0;
    const seat = measureDesignSeat(n ?? subRoot, depth, ctx, {
      isTreeRoot: (n ?? subRoot).data.isTreeRoot,
    });
    minX = Math.min(minX, p.x - seat.w / 2);
    maxX = Math.max(maxX, p.x + seat.w / 2);
    minY = Math.min(minY, p.y - seat.h / 2);
    maxY = Math.max(maxY, p.y + seat.h / 2);
  }
  if (!Number.isFinite(minX)) return { w: 0, h: 0 };
  return { w: maxX - minX, h: maxY - minY };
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
  anchorX: number;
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
    return { node, width: w, anchorX: w / 2, children: [], depth };
  }

  const gap = siblingGutter(children.length);
  const childBlocks = children.map((c) => buildBlock(c, depth + 1, ctx, skipChildIds));
  const innerSpan = childBlocks.reduce((sum, b, i) => sum + b.width + (i > 0 ? gap : 0), 0);
  const width = Math.max(self.w, innerSpan);
  const innerStart = (width - innerSpan) / 2;
  let cursor = innerStart;
  const placed: SeatBlock[] = [];
  for (const block of childBlocks) {
    const shifted: SeatBlock = {
      ...block,
      anchorX: cursor + block.anchorX,
    };
    placed.push(shifted);
    cursor += block.width + gap;
  }
  return {
    node,
    width,
    anchorX: width / 2,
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
    assignPositions(child, leftX, childY, ctx, positions);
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

function spreadFromRoot(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  factor: number,
) {
  const hub = positions.get(rootId);
  if (!hub) return;
  for (const [id, p] of positions) {
    if (id === rootId) continue;
    positions.set(id, {
      x: hub.x + (p.x - hub.x) * factor,
      y: hub.y + (p.y - hub.y) * factor,
    });
  }
}

function finalizeSeats(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  ctx: LayoutMeasureContext,
) {
  const gapPad = 18;
  for (let pass = 0; pass < 36; pass++) {
    const n = countCartesianOverlapPairs(displayRoot, positions, ctx, branchMap, gapPad);
    if (n === 0) break;
    resolveLayoutCollisions(displayRoot, positions, ctx, branchMap, {
      maxIter: 48,
      maxShift: 28,
    });
    if (pass % 3 === 2 && n > 0) spreadFromRoot(positions, displayRoot.id, 1.03);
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
  branchMap: Map<string, BranchKey>,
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
    finalizeSeats(displayRoot, positions, branchMap, ctx);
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

  const lane = 200;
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
  finalizeSeats(displayRoot, positions, branchMap, ctx);
  return positions;
}