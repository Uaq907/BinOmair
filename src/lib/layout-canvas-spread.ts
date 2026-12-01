import type { BranchKey } from "@/lib/branch-colors";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { boundsFromCartesian, type LayoutBounds } from "@/lib/layout-bounds";
import type { D3TreeNode } from "@/lib/tree";

export type ViewportSpread = { w: number; h: number };

/** توسيع هندسي من المركز نحو الأعلى واليمين واليسار لملء اللوحة */
export function spreadFactorsForViewport(
  displayRoot: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  viewport: ViewportSpread,
): { side: number; up: number } {
  const bounds: LayoutBounds = boundsFromCartesian(displayRoot, positions, 28);
  const padX = 0.06;
  const padY = 0.08;
  const targetW = viewport.w * (1 - padX * 2);
  const targetH = viewport.h * (1 - padY * 2);
  const side = Math.min(2.55, Math.max(1.12, targetW / Math.max(bounds.width, 320)));
  const up = Math.min(2.45, Math.max(1.12, targetH / Math.max(bounds.height, 280)));
  return { side, up };
}

export function spreadCartesianFromCenter(
  positions: Map<string, CartesianPoint>,
  rootId: string,
  branchMap: Map<string, BranchKey>,
  factors: { side: number; up: number },
): void {
  const mohWide = factors.up * 1.14;
  for (const [id, p] of positions) {
    if (id === rootId) {
      positions.set(id, { x: 0, y: 0 });
      continue;
    }
    const branch = branchMap.get(id) ?? "mohammed";
    if (branch === "center") continue;
    if (branch === "mohammed") {
      positions.set(id, { x: p.x * mohWide, y: p.y * factors.up });
    } else {
      positions.set(id, { x: p.x * factors.side, y: p.y * Math.max(1, factors.side * 0.96) });
    }
  }
}