import type { D3TreeNode } from "@/lib/tree";
import { measureDesignSeat } from "@/lib/design-lab/metrics";
import { nodeHeight, nodeWidth } from "@/lib/tree-node-size";

export type LayoutMeasureContext = {
  /** الشجرة الكاملة قبل الطي — لمعرفة وجود أبناء */
  filteredRoot: D3TreeNode;
  collapsed: Set<string>;
  /** تخطيط أسرع في المتصفح دون المساس بالدقة في سكربتات الاختبار */
  fastRadial?: boolean;
  /** ملصق أفقي — كبسولات أكبر لتطابق القراءة في الملصق */
  posterLayout?: boolean;
  /** مختبر التصميم — مقاعد أوسع */
  designLab?: boolean;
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
  if (ctx?.designLab) {
    return measureDesignSeat(node, depthInBranch, ctx, opts);
  }
  const isMain = depthInBranch === 0 && !opts?.isTreeRoot;
  const tier = isMain ? "main" : "normal";
  const name = layoutDisplayName(node, ctx);
  const isRoot = Boolean(opts?.isTreeRoot);
  let w = nodeWidth(name, isRoot, tier);
  let h = nodeHeight(isRoot, isMain, node.data.isDeceased);
  if (ctx?.posterLayout && !isRoot) {
    w = Math.round(w * (isMain ? 1.16 : 1.2)) + 6;
    h = Math.round(h * (isMain ? 1.12 : 1.14)) + 4;
  }
  if (!isRoot && hasCollapsibleChildren(node, ctx)) {
    w += 18;
    h += 6;
  }
  return { w, h, name, tier, isMain };
}