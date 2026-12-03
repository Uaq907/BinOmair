import type { D3TreeNode } from "@/lib/tree";
import { appendChildToTree, personRowToD3Node, type TreePersonRow } from "@/lib/tree-lazy";

export type TreePatchCreateChild = {
  type: "create_child";
  parentId: string;
  person: TreePersonRow;
};

export type TreePersonLabelPatch = {
  id: string;
  firstName?: string;
  isDeceased?: boolean;
  treeDisplayName?: string | null;
};

export type OnTreeRefresh = (
  patch?: TreePatchCreateChild,
  personPatch?: TreePersonLabelPatch,
) => void;

export function applyTreePatch(root: D3TreeNode, patch: TreePatchCreateChild): D3TreeNode {
  if (patch.type === "create_child") {
    return appendChildToTree(root, patch.parentId, personRowToD3Node(patch.person));
  }
  return root;
}

export function patchPersonInTree(
  root: D3TreeNode,
  personId: string,
  partial: Partial<TreePersonRow> & { firstName?: string; treeDisplayName?: string | null },
): D3TreeNode {
  const walk = (node: D3TreeNode): D3TreeNode => {
    const nextData =
      node.id === personId
        ? {
            ...node.data,
            ...partial,
            firstName: partial.firstName ?? node.data.firstName,
            treeDisplayName:
              partial.treeDisplayName !== undefined
                ? partial.treeDisplayName
                : node.data.treeDisplayName,
          }
        : node.data;
    const name =
      node.id === personId
        ? nextData.treeDisplayName ?? nextData.firstName ?? node.name
        : node.name;
    const children = node.children?.map(walk);
    return {
      ...node,
      name,
      data: nextData,
      children,
    };
  };
  return walk(root);
}