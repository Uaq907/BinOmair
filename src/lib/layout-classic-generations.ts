import type { D3TreeNode } from "@/lib/tree";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";
import { measureLayoutNode, type LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { siblingGapForCount } from "@/lib/poster-tier-layout";
import { maxDepth } from "@/lib/tree-ui";

/** فجوة ظاهرة بين فرعي علي وخليفة حتى لا يلتقي الربط */
const MAIN_BRANCH_GAP = 560;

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

function isAliKhalifaSplit(parentDepth: number, kids: D3TreeNode[]): boolean {
  if (parentDepth !== 1 || kids.length < 2) return false;
  const names = new Set(kids.map((kid) => kid.data.firstName?.trim()));
  return names.has("علي") && names.has("خليفة");
}

/**
 * شجرة عمودية: كل أب فوق أبنائه فقط، وفروع الإخوة متجاورة بلا تداخل خطوط.
 * علي وخليفة (ابنا محمد) يبقيان مفصولين عن بعض.
 */
export function layoutClassicByGenerations(
  treeRoot: D3TreeNode,
  levelGap: number,
  ctx?: LayoutMeasureContext,
): Map<string, CartesianPoint> {
  const positions = new Map<string, CartesianPoint>();
  const depthLimit = maxDepth(treeRoot);
  const yOf: number[] = [];
  let y = 0;

  for (let d = 0; d <= depthLimit; d++) {
    const layer = nodesAtDepth(treeRoot, d);
    let rowH = 56;
    for (const node of layer) {
      const box = measureLayoutNode(node, Math.max(0, d - 1), ctx, {
        isTreeRoot: Boolean(node.data.isTreeRoot),
      });
      rowH = Math.max(rowH, box.h);
    }
    yOf[d] = y;
    y += Math.max(levelGap, rowH + 48);
  }

  const shiftSubtree = (node: D3TreeNode, dx: number) => {
    const point = positions.get(node.id);
    if (point) positions.set(node.id, { x: point.x + dx, y: point.y });
    for (const child of node.children ?? []) shiftSubtree(child, dx);
  };

  const layoutNode = (node: D3TreeNode, depth: number): { min: number; max: number } => {
    const box = measureLayoutNode(node, Math.max(0, depth - 1), ctx, {
      isTreeRoot: Boolean(node.data.isTreeRoot),
    });
    const kids = node.children ?? [];
    const nodeY = yOf[depth] ?? 0;

    if (!kids.length) {
      positions.set(node.id, { x: 0, y: nodeY });
      return { min: -box.w / 2, max: box.w / 2 };
    }

    const normalGap = Math.max(40, siblingGapForCount(kids.length, "h"));
    const gap = isAliKhalifaSplit(depth, kids) ? Math.max(normalGap, MAIN_BRANCH_GAP) : normalGap;
    let cursor = 0;
    let firstMin = 0;
    let lastMax = 0;
    const childXs: number[] = [];

    kids.forEach((kid, index) => {
      const ext = layoutNode(kid, depth + 1);
      const dx = cursor + (index === 0 ? 0 : gap) - ext.min;
      shiftSubtree(kid, dx);
      const min = ext.min + dx;
      const max = ext.max + dx;
      if (index === 0) firstMin = min;
      lastMax = max;
      cursor = max;
      childXs.push(positions.get(kid.id)?.x ?? 0);
    });

    const parentX = (Math.min(...childXs) + Math.max(...childXs)) / 2;
    positions.set(node.id, { x: parentX, y: nodeY });
    return {
      min: Math.min(firstMin, parentX - box.w / 2),
      max: Math.max(lastMax, parentX + box.w / 2),
    };
  };

  layoutNode(treeRoot, 0);

  const rootPos = positions.get(treeRoot.id);
  if (rootPos) {
    const dx = -rootPos.x;
    for (const [id, point] of positions) {
      positions.set(id, { x: point.x + dx, y: point.y });
    }
  }
  return positions;
}
