import type { D3TreeNode } from "@/lib/tree";
import { nodeHeight, nodeWidth } from "@/lib/tree-node-size";

export type LayoutMeasureContext = {
  /** الشجرة الكاملة قبل الطي — لمعرفة وجود أبناء */
  filteredRoot: D3TreeNode;
  collapsed: Set<string>;
  /** تخطيط أسرع في المتصفح دون المساس بالدقة في سكربتات الاختبار */
  fastRadial?: boolean;
};

function findNode(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findNode(c, id);
    if (f) return f;
  }
  return null;
}

export function layoutDisplayName(
  node: D3TreeNode,
  ctx: LayoutMeasureContext | undefined,
): string {
  if (!ctx) return node.name;
  const full = findNode(ctx.filteredRoot, node.id);
  const hasChildren = Boolean(full?.children?.length);
  const folded = hasChildren && ctx.collapsed.has(node.id);
  return folded ? `${node.name} …` : node.name;
}

export function hasCollapsibleChildren(node: D3TreeNode, ctx: LayoutMeasureContext | undefined): boolean {
  if (!ctx) return Boolean(node.children?.length);
  return Boolean(findNode(ctx.filteredRoot, node.id)?.children?.length);
}

/** أبعاد الكبسولة + هامش زر (+) كما في FamilyTree */
export function measureLayoutNode(
  node: D3TreeNode,
  depthInBranch: number,
  ctx: LayoutMeasureContext | undefined,
  opts?: { isTreeRoot?: boolean },
) {
  const isMain = depthInBranch === 0 && !opts?.isTreeRoot;
  const tier = isMain ? "main" : "normal";
  const name = layoutDisplayName(node, ctx);
  const isRoot = Boolean(opts?.isTreeRoot);
  let w = nodeWidth(name, isRoot, tier);
  let h = nodeHeight(isRoot, isMain, node.data.isDeceased);
  if (!isRoot && hasCollapsibleChildren(node, ctx)) {
    w += 18;
    h += 6;
  }
  return { w, h, name, tier, isMain };
}