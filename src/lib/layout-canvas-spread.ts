import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { boundsFromCartesian, type LayoutBounds } from "@/lib/layout-bounds";
import type { D3TreeNode } from "@/lib/tree";

export type ViewportSpread = { w: number; h: number };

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
  const side = Math.min(2.35, Math.max(1, targetW / Math.max(full.width, 360)));
  const up = Math.min(2.25, Math.max(1, targetH / Math.max(full.height, 300)));

  // لا نُصغّر الإحداثيات أبداً — التوسيع فقط
  return {
    side: Math.max(1.08, side),
    up: Math.max(1.08, up),
  };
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