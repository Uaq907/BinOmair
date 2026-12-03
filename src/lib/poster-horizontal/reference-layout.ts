/**
 * تخطيط ملصق مرجعي v8 — صفوف أفقية لكل جيل (لا أعمدة طويلة).
 * الجذر في المركز، محمد للأعلى، علي/خليفة للأسفل مع ميل تدريجي حسب حجم الفرع.
 */
import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { countCartesianOverlapPairs } from "@/lib/layout-overlap";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";
import {
  packHorizontalLayer,
  siblingGapForCount,
} from "@/lib/poster-tier-layout";
import { measureLayoutNode } from "@/lib/layout-node-metrics";

const HUB_CORE = 380;
const MAX_SPAN = 10_800;

function findMohammedNode(root: D3TreeNode): D3TreeNode | null {
  const kids = root.children ?? [];
  return kids.find((c) => c.data.firstName === "محمد") ?? kids[0] ?? null;
}

function subtreeWeight(node: D3TreeNode, skip: ReadonlySet<string>): number {
  let n = 1;
  for (const c of node.children ?? []) {
    if (skip.has(c.id)) continue;
    n += subtreeWeight(c, skip);
  }
  return n;
}

function rowStep(levelGap: number, childCount: number, depthInBranch: number): number {
  const crowd = 1 + Math.min(0.2, childCount * 0.014 + depthInBranch * 0.024);
  return levelGap * 0.91 * crowd;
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

type SubtreeOpts = {
  rowDir: -1 | 1;
  skipChildIds?: ReadonlySet<string>;
  /** ميل أفقي لكل جيل (علي سالب، خليفة موجب) */
  fanPerDepth?: number;
};

/** كل جيل: صف أفقي تحت/فوق الأب — مطابق للملصق */
function layoutSubtreeByRows(
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  levelGap: number,
  ctx: LayoutMeasureContext | undefined,
  positions: Map<string, CartesianPoint>,
  opts: SubtreeOpts,
) {
  positions.set(branchRoot.id, { ...anchor });

  const walk = (parent: D3TreeNode, depthInBranch: number) => {
    const children = (parent.children ?? []).filter((c) => !opts.skipChildIds?.has(c.id));
    if (!children.length) return;
    const pp = positions.get(parent.id) ?? anchor;
    const rowY = pp.y + opts.rowDir * rowStep(levelGap, children.length, depthInBranch);
    const fan = (opts.fanPerDepth ?? 0) * depthInBranch;
    const cx = pp.x + fan;
    const gap = siblingGapForCount(children.length, "h");
    placeRowCentered(children, depthInBranch + 1, cx, rowY, gap, ctx, positions);
    packHorizontalLayer(children, depthInBranch + 1, rowY, gap, ctx, positions);
    for (const c of children) walk(c, depthInBranch + 1);
  };

  walk(branchRoot, 0);
}

function collectIds(root: D3TreeNode, acc: string[] = []): string[] {
  acc.push(root.id);
  for (const c of root.children ?? []) collectIds(c, acc);
  return acc;
}

function shiftIds(ids: string[], dx: number, dy: number, positions: Map<string, CartesianPoint>) {
  for (const id of ids) {
    const p = positions.get(id);
    if (p) positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function subtreeBox(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  pad = 20,
) {
  const ids = collectIds(root);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const p = positions.get(id);
    if (!p) continue;
    const node = findInTree(root, id);
    const { w, h } = measureLayoutNode(
      node ?? root,
      0,
      ctx,
      { isTreeRoot: node?.data.isTreeRoot },
    );
    minX = Math.min(minX, p.x - w / 2);
    maxX = Math.max(maxX, p.x + w / 2);
    minY = Math.min(minY, p.y - h / 2);
    maxY = Math.max(maxY, p.y + h / 2);
  }
  if (!Number.isFinite(minX)) return null;
  return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
}

function findInTree(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const hit = findInTree(c, id);
    if (hit) return hit;
  }
  return null;
}

/** تقدير نصف عرض فرع — يوزّع المسافة بحسب عدد الأحفاد */
function estimateBranchHalfWidth(
  node: D3TreeNode,
  levelGap: number,
  skip: ReadonlySet<string>,
): number {
  const w = subtreeWeight(node, skip);
  return Math.min(1_450, 98 + Math.sqrt(w) * 38 + levelGap * 0.45);
}

/** فصل خفيف بين علي وخليفة فقط (حد أقصى 72px لكل تمرير) */
function nudgeAliKhalifaApart(
  ali: D3TreeNode | null,
  khalifa: D3TreeNode | null,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext | undefined,
  minGap: number,
) {
  if (!ali || !khalifa) return;
  const aliIds = collectIds(ali);
  const khIds = collectIds(khalifa);
  for (let pass = 0; pass < 5; pass++) {
    const a = subtreeBox(ali, positions, ctx, 8);
    const b = subtreeBox(khalifa, positions, ctx, 8);
    if (!a || !b) break;
    const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    if (overlapX <= 0) break;
    const push = Math.min(72, overlapX * 0.45 + minGap * 0.35);
    shiftIds(aliIds, -push, 0, positions);
    shiftIds(khIds, push, 0, positions);
  }
}

function mergeBranchLocal(
  local: Map<string, CartesianPoint>,
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  positions: Map<string, CartesianPoint>,
) {
  const rootLocal = local.get(branchRoot.id) ?? { x: 0, y: 0 };
  const dx = anchor.x - rootLocal.x;
  const dy = anchor.y - rootLocal.y;
  for (const [id, p] of local) {
    positions.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function compressPreserveHub(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  maxSpan: number,
) {
  const hub = positions.get(rootId) ?? { x: 0, y: 0 };
  const maxR = maxSpan / 2;
  let farthest = 0;
  for (const p of positions.values()) {
    farthest = Math.max(farthest, Math.hypot(p.x - hub.x, p.y - hub.y));
  }
  if (farthest <= maxR) return;
  const tail = (maxR - HUB_CORE) / Math.max(farthest - HUB_CORE, 1);
  for (const [id, p] of positions) {
    const dx = p.x - hub.x;
    const dy = p.y - hub.y;
    const d = Math.hypot(dx, dy);
    if (d <= HUB_CORE || d < 1) continue;
    const nd = HUB_CORE + (d - HUB_CORE) * tail;
    const k = nd / d;
    positions.set(id, { x: hub.x + dx * k, y: hub.y + dy * k });
  }
}

function finalizeNoOverlap(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
  ctx: LayoutMeasureContext | undefined,
) {
  const repack = () => repackCartesianSiblingLayers(displayRoot, positions, branchMap, ctx);

  repack();
  for (let pass = 0; pass < 18; pass++) {
    const overlaps = countCartesianOverlapPairs(displayRoot, positions, ctx, branchMap, 6);
    if (overlaps === 0) break;
    resolveLayoutCollisions(displayRoot, positions, ctx, branchMap, {
      maxIter: 24,
      maxShift: 16,
    });
    repack();
  }
  compressPreserveHub(positions, displayRoot.id, MAX_SPAN);
  repack();
  for (let pass = 0; pass < 12; pass++) {
    if (countCartesianOverlapPairs(displayRoot, positions, ctx, branchMap, 6) === 0) break;
    resolveLayoutCollisions(displayRoot, positions, ctx, branchMap, { maxIter: 18, maxShift: 14 });
    repack();
  }
}

export function layoutPosterReference(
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
  positions.set(mohammed.id, moAnchor);

  const moLocal = new Map<string, CartesianPoint>();
  layoutSubtreeByRows(mohammed, { x: 0, y: 0 }, levelGap, ctx, moLocal, {
    rowDir: -1,
    skipChildIds: skipFork,
    fanPerDepth: 0,
  });
  mergeBranchLocal(moLocal, mohammed, moAnchor, positions);

  const sideDropY = Math.round(levelGap * 0.82);
  const aliFan = -levelGap * 0.09;
  const khFan = levelGap * 0.09;
  const centerGap = levelGap * 0.38;

  if (ali) {
    const stemAli = mainBranchStemLength(ali, "ali", ctx);
    const halfW = estimateBranchHalfWidth(ali, levelGap, new Set());
    const aliAnchor: CartesianPoint = {
      x: -(stemAli + halfW + centerGap * 0.55),
      y: sideDropY,
    };
    const aliLocal = new Map<string, CartesianPoint>();
    layoutSubtreeByRows(ali, { x: 0, y: 0 }, levelGap, ctx, aliLocal, {
      rowDir: 1,
      fanPerDepth: aliFan,
    });
    mergeBranchLocal(aliLocal, ali, aliAnchor, positions);
  }

  if (khalifa) {
    const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
    const halfW = estimateBranchHalfWidth(khalifa, levelGap, new Set());
    const khAnchor: CartesianPoint = {
      x: stemKh + halfW + centerGap * 0.55,
      y: sideDropY,
    };
    const khLocal = new Map<string, CartesianPoint>();
    layoutSubtreeByRows(khalifa, { x: 0, y: 0 }, levelGap, ctx, khLocal, {
      rowDir: 1,
      fanPerDepth: khFan,
    });
    mergeBranchLocal(khLocal, khalifa, khAnchor, positions);
  }

  nudgeAliKhalifaApart(ali, khalifa, positions, ctx, levelGap * 0.2);
  finalizeNoOverlap(treeRoot, positions, branchMap, ctx);

  return positions;
}