import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";

export function applyCollapsed(
  node: D3TreeNode,
  collapsed: Set<string>,
): D3TreeNode {
  if (collapsed.has(node.id)) {
    return { ...node, children: undefined };
  }
  const children = node.children?.map((c) => applyCollapsed(c, collapsed));
  if (!children?.length) {
    return { ...node, children: undefined };
  }
  return { ...node, children };
}

export function computeBranchMap(
  root: D3TreeNode,
): Map<string, BranchKey> {
  const map = new Map<string, BranchKey>();
  map.set(root.id, "center");

  const walk = (node: D3TreeNode, branch: BranchKey) => {
    const key = node.data.isTreeRoot ? "center" : branch;
    map.set(node.id, key);
    for (const child of node.children ?? []) {
      let childBranch = branch;
      if (node.data.isTreeRoot) {
        const b = branchForFirstName(child.data.firstName);
        if (b) childBranch = b;
      }
      walk(child, childBranch);
    }
  };

  walk(root, "center");
  return map;
}

export function maxDepth(node: D3TreeNode, depth = 0): number {
  const kids = node.children ?? [];
  if (!kids.length) return depth;
  return Math.max(...kids.map((c) => maxDepth(c, depth + 1)));
}

export function maxSiblingCount(node: D3TreeNode): number {
  let max = 0;
  const walk = (n: D3TreeNode) => {
    const nKids = n.children?.length ?? 0;
    if (nKids > max) max = nKids;
    n.children?.forEach(walk);
  };
  walk(node);
  return max;
}

/** إظهار فرع رئيسي واحد فقط (محمد / علي / خليفة) أو الكل */
export function collapseOtherMainBranches(
  root: D3TreeNode,
  branchFirstName: string | "all",
): Set<string> {
  if (branchFirstName === "all") return new Set();
  const hidden = new Set<string>();
  for (const child of root.children ?? []) {
    if (child.data.firstName !== branchFirstName) {
      hidden.add(child.id);
    }
  }
  return hidden;
}

/** طي الفروع العميقة افتراضياً — يُفتح بالضغط على + */
export function buildDefaultCollapsedSet(
  root: D3TreeNode,
  maxVisibleDepth = 3,
): Set<string> {
  const collapsed = new Set<string>();
  const walk = (node: D3TreeNode, depth: number) => {
    if (!node.children?.length) return;
    if (depth >= maxVisibleDepth) {
      collapsed.add(node.id);
      return;
    }
    for (const c of node.children) walk(c, depth + 1);
  };
  for (const child of root.children ?? []) walk(child, 1);
  return collapsed;
}

export function sliceForExport(
  root: D3TreeNode,
  scope: "all" | "محمد" | "علي" | "خليفة",
): D3TreeNode {
  if (scope === "all" || !root.children?.length) return root;
  const branch = root.children.find((c) => c.data.firstName === scope);
  if (!branch) return root;
  return { ...root, children: [branch] };
}