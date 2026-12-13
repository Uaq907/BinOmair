import type { D3TreeNode } from "@/lib/tree";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { siblingGapForCount } from "@/lib/poster-tier-layout";
import { maxDepth } from "@/lib/tree-ui";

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
  let y = 0;

  for (let d = 0; d <= depthLimit; d++) {
    const layer = nodesAtDepth(treeRoot, d);
    if (!layer.length) continue;
    const sized = layer.map((node) => {
      const isRoot = Boolean(node.data.isTreeRoot);
      const depthInBranch = d <= 1 || isRoot ? 0 : d - 1;
      const box = measureLayoutNode(node, depthInBranch, ctx, { isTreeRoot: isRoot });
      return { node, w: box.w, h: box.h };
    });
    const gap = Math.max(40, siblingGapForCount(layer.length, "h"));
    const totalW = sized.reduce((sum, item, i) => sum + item.w + (i > 0 ? gap : 0), 0);
    let x = -totalW / 2;
    let rowH = 0;
    for (const item of sized) {
      x += item.w / 2;
      positions.set(item.node.id, { x, y });
      x += item.w / 2 + gap;
      rowH = Math.max(rowH, item.h);
    }
    y += Math.max(levelGap, rowH + 48);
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