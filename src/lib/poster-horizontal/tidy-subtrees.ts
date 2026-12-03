/**
 * محرك ملصق v9 — Tidy Subtrees (Reingold–Tilford لـ n-ary).
 * كل فرع يحجز عرضاً = مجموع عروض الأبناء؛ الأب في منتصف أبنائه.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { siblingGapForCount } from "@/lib/poster-tier-layout";
import { measureLayoutNode } from "@/lib/layout-node-metrics";
import {
  finalizeNoOverlap,
  findMohammedNode,
  mergeBranchLocal,
  nudgeAliKhalifaApart,
} from "@/lib/poster-horizontal/layout-shared";

type TidyOpts = {
  rowDir: -1 | 1;
  skipChildIds?: ReadonlySet<string>;
  fanPerDepth?: number;
};

function filteredChildren(parent: D3TreeNode, skip?: ReadonlySet<string>) {
  return (parent.children ?? []).filter((c) => !skip?.has(c.id));
}

function rowStep(levelGap: number, childCount: number, depthInBranch: number): number {
  const crowd = 1 + Math.min(0.18, childCount * 0.012 + depthInBranch * 0.022);
  return levelGap * 0.89 * crowd;
}

/** عرض الشجرة الفرعية الكامل — أساس حجز المساحة */
export function measureSubtreeBreadth(
  node: D3TreeNode,
  depthInBranch: number,
  ctx: LayoutMeasureContext | undefined,
  opts: TidyOpts,
): number {
  const selfW = measureLayoutNode(node, depthInBranch, ctx).w;
  const children = filteredChildren(node, opts.skipChildIds);
  if (!children.length) return selfW;

  const gap = siblingGapForCount(children.length, "h");
  let sum = 0;
  for (let i = 0; i < children.length; i++) {
    sum += measureSubtreeBreadth(children[i]!, depthInBranch + 1, ctx, opts);
    if (i < children.length - 1) sum += gap;
  }
  return Math.max(selfW, sum);
}

function layoutTidyNode(
  node: D3TreeNode,
  x: number,
  y: number,
  depthInBranch: number,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  out: Map<string, CartesianPoint>,
  opts: TidyOpts,
) {
  out.set(node.id, { x, y });

  const children = filteredChildren(node, opts.skipChildIds);
  if (!children.length) return;

  const gap = siblingGapForCount(children.length, "h");
  const widths = children.map((c) => measureSubtreeBreadth(c, depthInBranch + 1, ctx, opts));
  const totalW = widths.reduce((s, w) => s + w, 0) + gap * Math.max(0, children.length - 1);

  const parentH = measureLayoutNode(node, depthInBranch, ctx).h;
  const step = rowStep(levelGap, children.length, depthInBranch) + parentH * 0.12;
  const rowY = y + opts.rowDir * step;
  const fan = (opts.fanPerDepth ?? 0) * (depthInBranch + 1);

  let cursor = x - totalW / 2;
  for (let i = 0; i < children.length; i++) {
    const w = widths[i]!;
    const cx = cursor + w / 2 + fan;
    layoutTidyNode(children[i]!, cx, rowY, depthInBranch + 1, levelGap, ctx, out, opts);
    cursor += w + gap;
  }
}

function layoutBranchLocal(
  branchRoot: D3TreeNode,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  opts: TidyOpts,
): Map<string, CartesianPoint> {
  const local = new Map<string, CartesianPoint>();
  layoutTidyNode(branchRoot, 0, 0, 0, levelGap, ctx, local, opts);
  return local;
}

export function layoutPosterTidyV9(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  branchMap: Map<string, BranchKey>,
): Map<string, CartesianPoint> {
  const positions = new Map<string, CartesianPoint>();
  positions.set(treeRoot.id, { x: 0, y: 0 });

  const mohammed = findMohammedNode(treeRoot);
  if (!mohammed) return positions;

  const ali = mohammed.children?.find((c) => c.data.firstName === "علي") ?? null;
  const khalifa = mohammed.children?.find((c) => c.data.firstName === "خليفة") ?? null;
  const skipFork = new Set<string>();
  if (ali) skipFork.add(ali.id);
  if (khalifa) skipFork.add(khalifa.id);

  const stemMo = mainBranchStemLength(mohammed, "mohammed", ctx);
  const moAnchor: CartesianPoint = { x: 0, y: -stemMo };

  const moOpts: TidyOpts = { rowDir: -1, skipChildIds: skipFork, fanPerDepth: 0 };
  mergeBranchLocal(layoutBranchLocal(mohammed, levelGap, ctx, moOpts), mohammed, moAnchor, positions);

  const sideDropY = Math.round(levelGap * 0.78);
  const centerGap = levelGap * 0.3;
  const aliFan = -levelGap * 0.08;
  const khFan = levelGap * 0.08;

  if (ali) {
    const stemAli = mainBranchStemLength(ali, "ali", ctx);
    const aliOpts: TidyOpts = { rowDir: 1, fanPerDepth: aliFan };
    const breadth = measureSubtreeBreadth(ali, 0, ctx, aliOpts);
    const aliAnchor: CartesianPoint = {
      x: -(stemAli + breadth / 2 + centerGap),
      y: sideDropY,
    };
    mergeBranchLocal(layoutBranchLocal(ali, levelGap, ctx, aliOpts), ali, aliAnchor, positions);
  }

  if (khalifa) {
    const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
    const khOpts: TidyOpts = { rowDir: 1, fanPerDepth: khFan };
    const breadth = measureSubtreeBreadth(khalifa, 0, ctx, khOpts);
    const khAnchor: CartesianPoint = {
      x: stemKh + breadth / 2 + centerGap,
      y: sideDropY,
    };
    mergeBranchLocal(layoutBranchLocal(khalifa, levelGap, ctx, khOpts), khalifa, khAnchor, positions);
  }

  nudgeAliKhalifaApart(ali, khalifa, positions, ctx, levelGap * 0.18);
  finalizeNoOverlap(treeRoot, positions, branchMap, ctx);

  const hub = positions.get(treeRoot.id) ?? { x: 0, y: 0 };
  if (hub.x !== 0 || hub.y !== 0) {
    const dx = -hub.x;
    const dy = -hub.y;
    for (const [id, p] of positions) {
      positions.set(id, { x: p.x + dx, y: p.y + dy });
    }
  }

  return positions;
}