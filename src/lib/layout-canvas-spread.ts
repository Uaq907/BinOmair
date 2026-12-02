import * as d3 from "d3";
import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { boundsFromCartesian, boundsFromPolar, type LayoutBounds } from "@/lib/layout-bounds";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";
import type { D3TreeNode } from "@/lib/tree";

export type ViewportSpread = { w: number; h: number };

/** حجم التخطيط المنطقي المرغوب لملاءمة الشاشة مع أسماء مقروءة */
export function layoutSpanCap(viewport: ViewportSpread): number {
  const w = Math.max(viewport.w, 280);
  const h = Math.max(viewport.h, 240);
  const minSide = Math.min(w, h);
  const maxSide = Math.max(w, h);
  return minSide * 3.65 + maxSide * 0.48 + 150;
}

/** يضغط إحداثيات التخطيط الكبيرة قبل zoom حتى تظهر الشجرة ضمن الإطار */
export function compressLayoutToMaxExtent(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  maxSpan: number = 10_500,
  pad = 44,
): void {
  const box = boundsFromCartesian(displayRoot, positions, pad);
  const span = Math.max(box.width, box.height, 1);
  if (span <= maxSpan) return;
  const scale = maxSpan / span;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (const [id, p] of positions) {
    positions.set(id, {
      x: cx + (p.x - cx) * scale,
      y: cy + (p.y - cy) * scale,
    });
  }
  const centered = boundsFromCartesian(displayRoot, positions, pad);
  const shiftX = (centered.x + centered.width / 2);
  const shiftY = (centered.y + centered.height / 2);
  if (Math.abs(shiftX) > 8 || Math.abs(shiftY) > 8) {
    for (const [id, p] of positions) {
      positions.set(id, { x: p.x - shiftX, y: p.y - shiftY });
    }
  }
}

/** يضغط التخطيط الكامل ليدخل في مساحة العرض (كل الأسماء دون طي) */
export function scaleLayoutToViewport(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  rootId: string,
  viewport: ViewportSpread,
): number {
  const full: LayoutBounds = boundsFromCartesian(displayRoot, positions, 32);
  const pad = 0.11;
  const sx = (viewport.w * (1 - pad * 2)) / Math.max(full.width, 1);
  const sy = (viewport.h * (1 - pad * 2)) / Math.max(full.height, 1);
  const target = Math.min(sx, sy);
  /** لا نضغط الإحداثيات دون 1 — التصغير يُكدّس الأسماء؛ الملاءمة تتم عبر compress + zoom */
  if (target < 1.001) return 1;
  const scale = Math.min(target, 1.32);
  if (Math.abs(scale - 1) < 0.001) return 1;
  const cx = full.x + full.width / 2;
  const cy = full.y + full.height / 2;
  for (const [id, p] of positions) {
    positions.set(id, {
      x: cx + (p.x - cx) * scale,
      y: cy + (p.y - cy) * scale,
    });
  }
  return scale;
}

/** يضبط نصف القطر في التخطيط الدائري ليدخل ضمن الإطار */
export function scalePolarHierarchyToViewport(
  rootNode: d3.HierarchyPointNode<D3TreeNode>,
  viewport: ViewportSpread,
): number {
  const bounds = boundsFromPolar(rootNode, 52);
  const cap = layoutSpanCap(viewport) * 0.94;
  const span = Math.max(bounds.width, bounds.height, 1);
  if (span <= cap) return 1;
  const scale = cap / span;
  rootNode.each((n) => {
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    pt.y *= scale;
  });
  return scale;
}

/** ضغط وتوسع وتفادي تداخل لكل أوضاع الإحداثيات على الشاشة */
export function applyViewportLayoutPass(
  style: "cartesian" | "classic",
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  rootId: string,
  viewport: ViewportSpread,
  layoutCtx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): void {
  if (style === "cartesian") {
    const factors = spreadFactorsForViewport(displayRoot, positions, viewport);
    spreadDescendantsFromCenter(displayRoot, positions, rootId, branchMap, factors);
  }
  compressLayoutToMaxExtent(displayRoot, positions, layoutSpanCap(viewport));
  if (style === "cartesian") {
    repackCartesianSiblingLayers(displayRoot, positions, branchMap, layoutCtx);
  }
  resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, {
    maxIter: style === "cartesian" ? 72 : 48,
  });
  scaleLayoutToViewport(displayRoot, positions, rootId, viewport);
  if (style === "cartesian") {
    repackCartesianSiblingLayers(displayRoot, positions, branchMap, layoutCtx);
  }
  resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, {
    maxIter: style === "cartesian" ? 40 : 28,
  });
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

/** توسيع ذرّية فقط (الأحفاد) دون تحريك رؤوس الفروع أو تصغير الشجرة */
export function spreadFactorsForViewport(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  viewport: ViewportSpread,
): { side: number; up: number } {
  const full: LayoutBounds = boundsFromCartesian(displayRoot, positions, 32);
  const padX = 0.07;
  const padY = 0.09;
  const targetW = viewport.w * (1 - padX * 2);
  const targetH = viewport.h * (1 - padY * 2);
  const sideNeed = targetW / Math.max(full.width, 280);
  const upNeed = targetH / Math.max(full.height, 240);
  const side = Math.min(1.65, Math.max(1, sideNeed));
  const up = Math.min(1.55, Math.max(1, upNeed));

  return { side, up };
}

/** يُطبَّق فقط على العُمق ≥ 2 حتى تبقى محمد/علي/خليفة قريبة من المركز */
export function spreadDescendantsFromCenter(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  rootId: string,
  branchMap: Map<string, BranchKey>,
  factors: { side: number; up: number },
): void {
  const depths = depthMap(displayRoot);
  const mohWide = factors.up * 1.12;

  for (const [id, p] of positions) {
    const depth = depths.get(id) ?? 0;
    if (id === rootId) {
      positions.set(id, { x: 0, y: 0 });
      continue;
    }
    if (depth <= 1) continue;

    const branch = branchMap.get(id) ?? "mohammed";
    if (branch === "mohammed") {
      positions.set(id, { x: p.x * mohWide, y: p.y * factors.up });
    } else if (branch === "ali" || branch === "khalifa") {
      positions.set(id, { x: p.x * factors.side, y: p.y * Math.max(1, factors.side * 0.97) });
    }
  }
}