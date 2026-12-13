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

function buildLeafCountMap(root: D3TreeNode): Map<string, number> {
  const memo = new Map<string, number>();
  const visit = (node: D3TreeNode): number => {
    const hit = memo.get(node.id);
    if (hit !== undefined) return hit;
    const kids = node.children ?? [];
    const n = kids.length ? kids.reduce((sum, c) => sum + visit(c), 0) : 1;
    memo.set(node.id, n);
    return n;
  };
  visit(root);
  return memo;
}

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

/** توزيع زاوي داخل القطاع (حلقات ثابتة لكل جيل — عرض المخطط المرجعي) */
function layoutWedgeSubtree(
  node: D3TreeNode,
  depth: number,
  angleStart: number,
  angleEnd: number,
  levelGap: number,
  hierarchyRoot: d3.HierarchyNode<D3TreeNode>,
  leafCounts: Map<string, number>,
) {
  const angle = (angleStart + angleEnd) / 2;
  const childCount = (node.children ?? []).length;
  const ringStep = levelGap * (0.68 + Math.min(childCount, 12) * 0.028);
  const radius =
    depth <= 0
      ? 0
      : depth === 1
        ? ROOT_HUB_RADIUS + 48
        : ROOT_HUB_RADIUS + 48 + (depth - 1) * ringStep;
  assignPoint(hierarchyRoot, node.id, angle, radius);

  const children = node.children ?? [];
  if (!children.length) return;

  const span = angleEnd - angleStart;
  const weights = children.map((c) => leafCounts.get(c.id) ?? 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const minSlice = Math.max(
    (Math.PI / 180) * 5.2,
    Math.min(span / (children.length * 1.35), (Math.PI / 180) * 11),
  );

  let slices = weights.map((w) => Math.max((span * w) / totalWeight, minSlice));
  const sum = slices.reduce((a, b) => a + b, 0);
  if (sum > span) {
    slices = slices.map((s) => (s / sum) * span);
  }

  let cursor = angleStart;
  for (let i = 0; i < children.length; i++) {
    const a0 = cursor;
    const a1 = cursor + slices[i]!;
    layoutWedgeSubtree(children[i]!, depth + 1, a0, a1, levelGap, hierarchyRoot, leafCounts);
    cursor = a1;
  }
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
  const leafCounts = buildLeafCountMap(dataRoot);

  const mains = root.children ?? [];
  const singleBranch = mains.length === 1;

  for (const main of mains) {
    const branch = branchForFirstName(main.data.data.firstName) ?? "mohammed";
    const center = SECTOR_CENTER[branch];
    const wedge = singleBranch ? Math.PI * 1.12 : SECTOR_WIDTH;
    const a0 = center - wedge / 2;
    const a1 = center + wedge / 2;
    layoutWedgeSubtree(main.data, 1, a0, a1, levelGap, root, leafCounts);
  }

  for (let pass = 0; pass < 3; pass++) packPolarAngles(pointRoot, ctx);
  return pointRoot;
}

export function ornateLayoutMaxRadius(depthMax: number, levelGap: number): number {
  return depthMax * levelGap + 80;
}