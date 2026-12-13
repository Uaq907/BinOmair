import * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";
import { ROOT_HUB_RADIUS } from "@/lib/layout-hub-stem";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";

/** زاوية d3 (x): محمد أعلى، علي يسار، خليفة يمين */
const SECTOR_CENTER: Record<BranchKey, number> = {
  center: 0,
  mohammed: 0,
  ali: (3 * Math.PI) / 2,
  khalifa: Math.PI / 2,
};

const SECTOR_WIDTH = (Math.PI * 2) / 3 - 0.08;

function findNode(
  root: d3.HierarchyNode<D3TreeNode>,
  id: string,
): d3.HierarchyPointNode<D3TreeNode> | null {
  let found: d3.HierarchyPointNode<D3TreeNode> | null = null;
  root.each((n) => {
    if (n.data.id === id) found = n as d3.HierarchyPointNode<D3TreeNode>;
  });
  return found;
}

function polarPoint(angle: number, radius: number) {
  const deg = (angle * 180) / Math.PI - 90;
  const rad = (deg * Math.PI) / 180;
  return { x: radius * Math.cos(rad), y: radius * Math.sin(rad) };
}

function shiftAngle(node: d3.HierarchyPointNode<D3TreeNode>, delta: number) {
  node.x += delta;
  for (const child of node.children ?? []) {
    shiftAngle(child as d3.HierarchyPointNode<D3TreeNode>, delta);
  }
}

function boxesOverlap(
  a: d3.HierarchyPointNode<D3TreeNode>,
  b: d3.HierarchyPointNode<D3TreeNode>,
  ctx: LayoutMeasureContext | undefined,
) {
  const pa = polarPoint(a.x, a.y);
  const pb = polarPoint(b.x, b.y);
  const sa = measureLayoutNode(a.data, Math.max(0, a.depth - 1), ctx, {
    isTreeRoot: a.data.data.isTreeRoot,
  });
  const sb = measureLayoutNode(b.data, Math.max(0, b.depth - 1), ctx, {
    isTreeRoot: b.data.data.isTreeRoot,
  });
  const sepX = Math.abs(pa.x - pb.x) - (sa.w + sb.w) / 2;
  const sepY = Math.abs(pa.y - pb.y) - (sa.h + sb.h) / 2;
  return { hit: sepX < 6 && sepY < 6, short: Math.max(6 - sepX, 6 - sepY, 8) };
}

/** يبعد الإخوة المتداخلين على القوس دون خلط أبناء الأب الآخر */
function relaxSiblingAngles(
  root: d3.HierarchyPointNode<D3TreeNode>,
  ctx: LayoutMeasureContext | undefined,
) {
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    root.each((node) => {
      const kids = (node.children ?? []) as d3.HierarchyPointNode<D3TreeNode>[];
      if (kids.length < 2) return;
      const ordered = [...kids].sort((a, b) => a.x - b.x);
      for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i - 1]!;
        const cur = ordered[i]!;
        const gap = boxesOverlap(prev, cur, ctx);
        if (!gap.hit) continue;
        const radius = Math.max(cur.y, prev.y, 160);
        const delta = Math.min(0.35, (gap.short + 10) / radius);
        for (let k = i; k < ordered.length; k++) shiftAngle(ordered[k]!, delta);
        moved = true;
      }
    });
    if (!moved) break;
  }
}

/** يبعد الأسماء المتجاورة على الحلقة نفسها حتى لا تتداخل الكبسولات */
function separateRingAngles(
  root: d3.HierarchyPointNode<D3TreeNode>,
  ctx: LayoutMeasureContext | undefined,
) {
  const nodes: d3.HierarchyPointNode<D3TreeNode>[] = [];
  root.each((node) => {
    const point = node as d3.HierarchyPointNode<D3TreeNode>;
    if (point.depth > 0) nodes.push(point);
  });
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    const buckets = new Map<number, d3.HierarchyPointNode<D3TreeNode>[]>();
    for (const node of nodes) {
      const key = Math.round(node.y / 36);
      const list = buckets.get(key) ?? [];
      list.push(node);
      buckets.set(key, list);
    }
    for (const bucket of buckets.values()) {
      bucket.sort((a, b) => a.x - b.x);
      for (let i = 1; i < bucket.length; i++) {
        const prev = bucket[i - 1]!;
        const cur = bucket[i]!;
        const gap = boxesOverlap(prev, cur, ctx);
        if (!gap.hit) continue;
        const delta = Math.min(0.22, (gap.short + 20) / Math.max(cur.y, 180));
        for (let k = i; k < bucket.length; k++) shiftAngle(bucket[k]!, delta);
        moved = true;
        break;
      }
      if (moved) break;
    }
    if (!moved) break;
  }
}

function assignPoint(
  root: d3.HierarchyNode<D3TreeNode>,
  id: string,
  angle: number,
  radius: number,
) {
  const g = findNode(root, id);
  if (!g) return;
  g.x = angle;
  g.y = radius;
}

function ringStep(levelGap: number) {
  return Math.max(156, levelGap * 1.08);
}

type SpanNode = {
  node: D3TreeNode;
  a0: number;
  a1: number;
  depth: number;
  children: SpanNode[];
};

function nodeBox(
  node: D3TreeNode,
  depth: number,
  ctx: LayoutMeasureContext | undefined,
) {
  return measureLayoutNode(node, Math.max(0, depth - 1), ctx, {
    isTreeRoot: Boolean(node.data.isTreeRoot),
  });
}

/** أصغر زاوية تكفي الكبسولة وأبناءها على أنصاف الأقطار الحالية */
function minAngle(
  node: D3TreeNode,
  depth: number,
  radiusByDepth: number[],
  ctx: LayoutMeasureContext | undefined,
): number {
  const box = nodeBox(node, depth, ctx);
  const size = Math.max(box.w, box.h) + 30;
  const own = size / Math.max(radiusByDepth[depth] ?? 200, 80);
  const children = node.children ?? [];
  if (!children.length) return own;
  let sum = 0;
  for (const child of children) sum += minAngle(child, depth + 1, radiusByDepth, ctx);
  return Math.max(own, sum);
}

function assignSpans(
  node: D3TreeNode,
  a0: number,
  a1: number,
  depth: number,
  radiusByDepth: number[],
  ctx: LayoutMeasureContext | undefined,
): SpanNode {
  const children = node.children ?? [];
  const needs = children.map((child) => minAngle(child, depth + 1, radiusByDepth, ctx));
  const total = needs.reduce((sum, need) => sum + need, 0);
  const span = a1 - a0;
  const extra = Math.max(0, span - total);
  let cursor = a0;
  const placed: SpanNode[] = [];
  children.forEach((child, index) => {
    const need = needs[index] ?? 0;
    const slice =
      total > 0 ? need + extra * (need / total) : span / Math.max(children.length, 1);
    placed.push(assignSpans(child, cursor, cursor + slice, depth + 1, radiusByDepth, ctx));
    cursor += slice;
  });
  return { node, a0, a1, depth, children: placed };
}

function placeSpanTree(
  span: SpanNode,
  radiusByDepth: number[],
  hierarchyRoot: d3.HierarchyNode<D3TreeNode>,
) {
  const radius = radiusByDepth[span.depth] ?? radiusByDepth[radiusByDepth.length - 1] ?? 240;
  assignPoint(hierarchyRoot, span.node.id, (span.a0 + span.a1) / 2, radius);
  for (const child of span.children) placeSpanTree(child, radiusByDepth, hierarchyRoot);
}

function maxTreeDepth(node: D3TreeNode, depth: number): number {
  let max = depth;
  for (const child of node.children ?? []) max = Math.max(max, maxTreeDepth(child, depth + 1));
  return max;
}

function radiiAtScale(scale: number, maxDepth: number, levelGap: number) {
  const step = ringStep(levelGap);
  const radiusByDepth = Array.from({ length: maxDepth + 1 }, () => 0);
  radiusByDepth[1] = ROOT_HUB_RADIUS + 86;
  for (let depth = 2; depth <= maxDepth; depth++) {
    const base = radiusByDepth[1]! + (depth - 1) * step;
    radiusByDepth[depth] = radiusByDepth[1]! + (base - radiusByDepth[1]!) * scale;
  }
  return radiusByDepth;
}

function fitRadialScale(
  sectors: { node: D3TreeNode; depth: number; span: number }[],
  maxDepth: number,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
) {
  let scale = 1;
  for (let pass = 0; pass < 8; pass++) {
    const radii = radiiAtScale(scale, maxDepth, levelGap);
    let factor = 1;
    for (const sector of sectors) {
      const need = minAngle(sector.node, sector.depth, radii, ctx);
      factor = Math.max(factor, need / Math.max(sector.span, 0.05));
    }
    if (factor <= 1.02) break;
    scale *= factor * 1.04;
  }
  return radiiAtScale(scale, maxDepth, levelGap);
}

/**
 * تخطيط ثلاث قطاعات + حلقات متحدة المركز (مثل الإنفوجرافيك المرجعي).
 * يتكيّف تلقائياً عند إضافة أو حذف أفراد.
 */
export function packPolarAngles(
  root: d3.HierarchyPointNode<D3TreeNode>,
  ctx?: LayoutMeasureContext,
): void {
  const byParent = new Map<string, d3.HierarchyPointNode<D3TreeNode>[]>();
  root.each((n) => {
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    if (!pt.parent || pt.depth < 1) return;
    const list = byParent.get(pt.parent.data.id) ?? [];
    list.push(pt);
    byParent.set(pt.parent.data.id, list);
  });

  for (const layer of byParent.values()) {
    if (layer.length < 2) continue;
    layer.sort((a, b) => a.x - b.x);
    const depth = layer[0]?.depth ?? 2;
    for (let i = 1; i < layer.length; i++) {
      const prev = layer[i - 1]!;
      const cur = layer[i]!;
      const r = Math.max(80, (prev.y + cur.y) / 2);
      const wPrev = measureLayoutNode(prev.data, Math.max(0, depth - 2), ctx).w;
      const wCur = measureLayoutNode(cur.data, Math.max(0, depth - 2), ctx).w;
      const minDelta = (wPrev + wCur) / (2 * r) + 0.11;
      if (cur.x - prev.x < minDelta) cur.x = prev.x + minDelta;
    }
  }
}

export function layoutOrnateThreeBranches(
  root: d3.HierarchyNode<D3TreeNode>,
  levelGap: number,
  ctx?: LayoutMeasureContext,
): d3.HierarchyPointNode<D3TreeNode> {
  const pointRoot = root as d3.HierarchyPointNode<D3TreeNode>;
  pointRoot.x = 0;
  pointRoot.y = 0;

  const dataRoot = root.data;
  const mohammed =
    dataRoot.children?.find((child) => child.data.firstName?.trim() === "محمد") ??
    dataRoot.children?.[0];
  if (!mohammed) return pointRoot;

  const ali = mohammed.children?.find((child) => child.data.firstName?.trim() === "علي");
  const khalifa = mohammed.children?.find((child) => child.data.firstName?.trim() === "خليفة");
  const mohRadius = ROOT_HUB_RADIUS + 86;
  assignPoint(root, mohammed.id, 0, mohRadius);

  const others = (mohammed.children ?? []).filter((child) => child !== ali && child !== khalifa);
  const sectors: { node: D3TreeNode; depth: number; span: number; a0: number; a1: number }[] = [];
  if (others.length) {
    const slice = 1.15 / others.length;
    others.forEach((child, index) => {
      const a0 = -0.575 + index * slice;
      sectors.push({ node: child, depth: 2, span: slice, a0, a1: a0 + slice });
    });
  }

  if (ali) {
    sectors.push({
      node: ali,
      depth: 2,
      span: Math.PI * 2 - 0.46 - (Math.PI + 0.34),
      a0: Math.PI + 0.34,
      a1: Math.PI * 2 - 0.46,
    });
  }
  if (khalifa) {
    sectors.push({
      node: khalifa,
      depth: 2,
      span: Math.PI - 0.34 - 0.46,
      a0: 0.46,
      a1: Math.PI - 0.34,
    });
  }

  if (!ali && !khalifa && !others.length) {
    const branch = branchForFirstName(mohammed.data.firstName) ?? "mohammed";
    const center = SECTOR_CENTER[branch];
    const wedge = SECTOR_WIDTH;
    sectors.push({
      node: mohammed,
      depth: 1,
      span: wedge,
      a0: center - wedge / 2,
      a1: center + wedge / 2,
    });
  }

  if (sectors.length) {
    let maxDepth = 1;
    for (const sector of sectors) maxDepth = Math.max(maxDepth, maxTreeDepth(sector.node, sector.depth));
    const radiusByDepth = fitRadialScale(sectors, maxDepth, levelGap, ctx);
    for (const sector of sectors) {
      const span = assignSpans(sector.node, sector.a0, sector.a1, sector.depth, radiusByDepth, ctx);
      placeSpanTree(span, radiusByDepth, root);
    }
  }

  relaxSiblingAngles(pointRoot, ctx);
  separateRingAngles(pointRoot, ctx);
  return pointRoot;
}

export function ornateLayoutMaxRadius(depthMax: number, levelGap: number): number {
  return depthMax * levelGap + 80;
}