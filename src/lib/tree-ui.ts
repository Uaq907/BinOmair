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

  const walk = (node: D3TreeNode, branch: BranchKey, parent?: D3TreeNode) => {
    const key = node.data.isTreeRoot ? "center" : branch;
    map.set(node.id, key);
    for (const child of node.children ?? []) {
      let childBranch = branch;
      if (node.data.isTreeRoot) {
        const b = branchForFirstName(child.data.firstName);
        if (b) childBranch = b;
      } else if (
        node.data.firstName === "محمد" &&
        parent?.data.isTreeRoot
      ) {
        if (child.data.firstName === "علي") childBranch = "ali";
        else if (child.data.firstName === "خليفة") childBranch = "khalifa";
      }
      walk(child, childBranch, node);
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

/** الطي الافتراضي: إظهار الجذر والفروع الرئيسية، وطي الأجيال الأعمق لتفادي التكدّس */
export function defaultExplorationCollapsed(root: D3TreeNode): Set<string> {
  const collapsed = new Set<string>();
  const walk = (node: D3TreeNode, depth: number) => {
    for (const child of node.children ?? []) {
      if (depth >= 2 && (child.children?.length ?? 0) > 0) {
        collapsed.add(child.id);
      }
      walk(child, depth + 1);
    }
  };
  walk(root, 0);
  return collapsed;
}

export function ancestorIdsToReveal(
  root: D3TreeNode,
  targetId: string,
): string[] | null {
  const trail: string[] = [];
  const dfs = (node: D3TreeNode, stack: string[]): boolean => {
    if (node.id === targetId) {
      trail.push(...stack);
      return true;
    }
    for (const child of node.children ?? []) {
      if (dfs(child, [...stack, node.id])) return true;
    }
    return false;
  };
  if (!dfs(root, [])) return null;
  return trail;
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
  const rootMohammed = root.children?.find((c) => c.data.firstName === "محمد");
  if (rootMohammed?.children?.length) {
    for (const c of rootMohammed.children) {
      if (c.data.firstName !== branchFirstName) hidden.add(c.id);
    }
    if (branchFirstName !== "محمد") {
      for (const c of root.children ?? []) {
        if (c.id !== rootMohammed.id) hidden.add(c.id);
      }
    }
    return hidden;
  }
  for (const child of root.children ?? []) {
    if (child.data.firstName !== branchFirstName) hidden.add(child.id);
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
  const rootMohammed = root.children.find((c) => c.data.firstName === "محمد");
  if (rootMohammed?.children?.length && scope !== "محمد") {
    const sub = rootMohammed.children.find((c) => c.data.firstName === scope);
    if (!sub) return root;
    return {
      ...root,
      children: [{ ...rootMohammed, children: [sub] }],
    };
  }
  const branch = root.children.find((c) => c.data.firstName === scope);
  if (!branch) return root;
  return { ...root, children: [branch] };
}