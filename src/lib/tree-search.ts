import type { D3TreeNode } from "@/lib/tree";

export function findFirstNodeByQuery(root: D3TreeNode, query: string): D3TreeNode | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  let found: D3TreeNode | null = null;
  const walk = (node: D3TreeNode) => {
    if (found) return;
    const display = node.data.displayName?.toLowerCase() ?? "";
    if (
      node.name.toLowerCase().includes(q) ||
      node.data.firstName.toLowerCase().includes(q) ||
      display.includes(q)
    ) {
      found = node;
      return;
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(root);
  return found;
}