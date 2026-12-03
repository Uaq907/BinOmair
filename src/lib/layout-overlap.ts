import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";
import { compressLayoutToMaxExtent, layoutSpanCap, type ViewportSpread } from "@/lib/layout-canvas-spread";
import * as d3 from "d3";
import { measureLayoutNode } from "@/lib/layout-node-metrics";
import { polarToScreen } from "@/lib/tree-layout-styles";
import { tierForDepth } from "@/lib/tree-node-size";
import { packPolarAngles } from "@/lib/ornate-tree-layout";

function collectIds(root: D3TreeNode, acc: string[] = []): string[] {
  acc.push(root.id);
  for (const c of root.children ?? []) collectIds(c, acc);
  return acc;
}

function isDescendantOf(root: D3TreeNode, ancestorId: string, nodeId: string): boolean {
  if (ancestorId === nodeId) return false;
  const stack = [root];
  let start: D3TreeNode | null = null;
  while (stack.length) {
    const n = stack.pop()!;
    if (n.id === ancestorId) {
      start = n;
      break;
    }
    for (const c of n.children ?? []) stack.push(c);
  }
  if (!start) return false;
  return collectIds(start).includes(nodeId);
}

function findNodeById(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findNodeById(c, id);
    if (f) return f;
  }
  return null;
}

type CountBox = { id: string; x: number; y: number; w: number; h: number };

/** يحسب أزواج التداخل بين مربعات العقد (باستثناء سلسلة الأب-الابن) */
export function countCartesianOverlapPairs(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
  gap = 4,
): number {
  const boxes: CountBox[] = [];

  const walk = (node: D3TreeNode, depth: number) => {
    const p = positions.get(node.id);
    if (p) {
      const { w, h } = measureLayoutNode(node, Math.max(0, depth - 1), ctx, {
        isTreeRoot: node.data.isTreeRoot,
      });
      boxes.push({
        id: node.id,
        x: p.x,
        y: p.y,
        w: w + gap * 2,
        h: h + gap * 2,
      });
    }
    for (const c of node.children ?? []) walk(c, depth + 1);
  };
  walk(displayRoot, 0);

  let pairs = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      if (isDescendantOf(displayRoot, a.id, b.id) || isDescendantOf(displayRoot, b.id, a.id)) {
        continue;
      }
      const sepX = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
      const sepY = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
      if (sepX < 0 && sepY < 0) pairs++;
    }
  }
  return pairs;
}

export function countPolarOverlapPairs(
  rootNode: d3.HierarchyPointNode<D3TreeNode>,
  ctx: LayoutMeasureContext | undefined,
  gap = 4,
): number {
  type Box = { x: number; y: number; w: number; h: number };
  const boxes: Box[] = [];

  rootNode.each((n) => {
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    const scr = polarToScreen(pt.x, pt.y);
    const isRoot = pt.data.data.isTreeRoot;
    const isMain = pt.depth === 1 && !isRoot;
    const { w, h } = measureLayoutNode(pt.data, isMain ? 0 : pt.depth, ctx, { isTreeRoot: isRoot });
    const radius = Math.max(pt.y, 40);
    const arcW = ((w + gap * 2) / radius) * 0.55;
    boxes.push({
      x: scr.x,
      y: scr.y,
      w: Math.max(w + gap * 2, arcW * radius * 0.45),
      h: h + gap * 2,
    });
  });

  let pairs = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const sepX = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
      const sepY = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
      if (sepX < 0 && sepY < 0) pairs++;
    }
  }
  return pairs;
}

function inflateFromCenter(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  factor: number,
): void {
  if (Math.abs(factor - 1) < 0.001) return;
  for (const [id, p] of positions) {
    if (id === rootId) continue;
    positions.set(id, { x: p.x * factor, y: p.y * factor });
  }
}

function inflatePolarRadii(
  rootNode: d3.HierarchyPointNode<D3TreeNode>,
  factor: number,
): void {
  rootNode.each((n) => {
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    if (pt.depth > 0) pt.y *= factor;
  });
}

/** تسوية سريعة بعد التخطيط الهندسي — بلا حلقات ثقيلة */
export function finalizeCartesianLayout(
  style: "cartesian" | "classic",
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  layoutCtx: LayoutMeasureContext | undefined,
  viewport?: ViewportSpread | null,
  opts?: { fast?: boolean; skipViewportCompress?: boolean },
): void {
  const maxOuterPass = opts?.fast ? 14 : 28;
  const maxInnerIter = opts?.fast ? 28 : 44;
  const repack = () => {
    if (style === "cartesian") {
      repackCartesianSiblingLayers(displayRoot, positions, branchMap, layoutCtx);
    }
  };

  repack();
  let stale = 0;
  for (let pass = 0; pass < maxOuterPass; pass++) {
    const before = countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap);
    if (before === 0) break;
    resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: maxInnerIter });
    repack();
    const after = countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap);
    if (after >= before) {
      stale++;
      if (stale >= 3) {
        inflateFromCenter(positions, displayRoot.id, 1.055);
        stale = 0;
        repack();
      }
    } else stale = 0;
  }

  if (viewport && !opts?.skipViewportCompress) {
    compressLayoutToMaxExtent(displayRoot, positions, layoutSpanCap(viewport) * 1.85);
    repack();
    for (let pass = 0; pass < 10; pass++) {
      if (countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap) === 0) break;
      resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: 32 });
      repack();
    }
  }

  if (countCartesianOverlapPairs(displayRoot, positions, layoutCtx, branchMap) > 0) {
    inflateFromCenter(positions, displayRoot.id, 1.048);
    repack();
    resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, { maxIter: 64 });
    repack();
  }
}

export function applyViewportLayoutPass(
  style: "cartesian" | "classic",
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  _rootId: string,
  viewport: ViewportSpread,
  layoutCtx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
  opts?: { fast?: boolean; skipViewportCompress?: boolean },
): void {
  finalizeCartesianLayout(style, displayRoot, positions, branchMap, layoutCtx, viewport, opts);
}

export function layoutRadialWithAutoSpacing(
  hierarchy: d3.HierarchyNode<D3TreeNode>,
  baseGap: number,
  layoutFn: (h: d3.HierarchyNode<D3TreeNode>, gap: number) => d3.HierarchyPointNode<D3TreeNode>,
  ctx?: LayoutMeasureContext,
): d3.HierarchyPointNode<D3TreeNode> {
  const root = layoutFn(hierarchy, baseGap * 1.16);
  const radialPasses = ctx?.fastRadial ? 10 : 16;
  const inflate = ctx?.fastRadial ? 1.022 : 1.026;
  for (let pass = 0; pass < radialPasses; pass++) {
    inflatePolarRadii(root, inflate);
    packPolarAngles(root, ctx);
  }
  return root;
}