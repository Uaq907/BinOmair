import * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";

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
  assignPoint(hierarchyRoot, node.id, angle, depth * levelGap);

  const children = node.children ?? [];
  if (!children.length) return;

  const span = angleEnd - angleStart;
  const weights = children.map((c) => leafCounts.get(c.id) ?? 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const minSlice = Math.min(span / (children.length * 1.5), (Math.PI / 180) * 4.5);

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
export function layoutOrnateThreeBranches(
  root: d3.HierarchyNode<D3TreeNode>,
  levelGap: number,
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

  return pointRoot;
}

export function ornateLayoutMaxRadius(depthMax: number, levelGap: number): number {
  return depthMax * levelGap + 80;
}