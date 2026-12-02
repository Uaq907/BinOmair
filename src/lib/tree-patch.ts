import type { D3TreeNode } from "@/lib/tree";
import { appendChildToTree, personRowToD3Node, type TreePersonRow } from "@/lib/tree-lazy";

export type TreePatchCreateChild = {
  type: "create_child";
  parentId: string;
  person: TreePersonRow;
};

export function applyTreePatch(root: D3TreeNode, patch: TreePatchCreateChild): D3TreeNode {
  if (patch.type === "create_child") {
    return appendChildToTree(root, patch.parentId, personRowToD3Node(patch.person));
  }
  return root;
}