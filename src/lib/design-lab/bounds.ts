import type { D3TreeNode } from "@/lib/tree";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import type { LayoutBounds } from "@/lib/layout-bounds";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { measureDesignSeat } from "@/lib/design-lab/metrics";

export function boundsFromDesignLayout(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  ctx: LayoutMeasureContext,
  pad = 48,
): LayoutBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const walk = (node: D3TreeNode, depth: number) => {
    const p = positions.get(node.id);
    if (p) {
      const { w, h } = measureDesignSeat(node, Math.max(0, depth - 1), ctx, {
        isTreeRoot: node.data.isTreeRoot,
      });
      minX = Math.min(minX, p.x - w / 2);
      maxX = Math.max(maxX, p.x + w / 2);
      minY = Math.min(minY, p.y - h / 2);
      maxY = Math.max(maxY, p.y + h / 2);
    }
    for (const c of node.children ?? []) walk(c, depth + 1);
  };
  walk(root, 0);

  if (!Number.isFinite(minX)) {
    return { x: -pad, y: -pad, width: pad * 2, height: pad * 2 };
  }
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}