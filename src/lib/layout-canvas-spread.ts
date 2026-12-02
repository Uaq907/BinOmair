import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { boundsFromCartesian, type LayoutBounds } from "@/lib/layout-bounds";
import type { D3TreeNode } from "@/lib/tree";

export type ViewportSpread = { w: number; h: number };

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
  /** لا نضغط الإحداثيات لأن ذلك يسبّب تداخلاً بصرياً — التكبير يتم عبر zoom فقط */
  const scale = Math.min(Math.max(sx, sy, 1), 1.35);
  if (scale <= 1.001) return 1;
  for (const [id, p] of positions) {
    if (id === rootId) continue;
    positions.set(id, { x: p.x * scale, y: p.y * scale });
  }
  return scale;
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
  const side = Math.min(2.8, Math.max(1, sideNeed));
  const up = Math.min(2.6, Math.max(1, upNeed));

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