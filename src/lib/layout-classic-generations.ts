import type { D3TreeNode } from "@/lib/tree";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { packHorizontalLayer, siblingGapForCount } from "@/lib/poster-tier-layout";
import { maxDepth } from "@/lib/tree-ui";

function generationStepY(levelGap: number, depth: number): number {
  return levelGap * (0.92 + Math.min(depth, 6) * 0.03);
}

function nodesAtDepth(root: D3TreeNode, targetDepth: number): D3TreeNode[] {
  const layer: D3TreeNode[] = [];
  const walk = (node: D3TreeNode, depth: number) => {
    if (depth === targetDepth) {
      layer.push(node);
      return;
    }
    if (depth > targetDepth) return;
    for (const c of node.children ?? []) walk(c, depth + 1);
  };
  walk(root, 0);
  return layer;
}

/**
 * شجرة عمودية: الجذر أعلى المركز، كل جيل في صف واحد، الأسماء في الطبقة دون تداخل.
 */
export function layoutClassicByGenerations(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx?: LayoutMeasureContext,
): Map<string, CartesianPoint> {
  const positions = new Map<string, CartesianPoint>();
  const depthLimit = maxDepth(treeRoot);

  for (let d = 0; d <= depthLimit; d++) {
    const layer = nodesAtDepth(treeRoot, d);
    if (!layer.length) continue;
    const y = d * generationStepY(levelGap, d);
    const gap = siblingGapForCount(layer.length, "h");
    for (let i = 0; i < layer.length; i++) {
      const n = layer[i]!;
      positions.set(n.id, { x: i * 140, y });
    }
    packHorizontalLayer(layer, Math.max(0, d - 1), y, gap, ctx, positions);
  }

  const rootPos = positions.get(treeRoot.id);
  if (rootPos) {
    const dx = -rootPos.x;
    for (const [id, p] of positions) {
      positions.set(id, { x: p.x + dx, y: p.y });
    }
  }
  return positions;
}