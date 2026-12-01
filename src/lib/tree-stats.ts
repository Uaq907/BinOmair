import type { D3TreeNode } from "@/lib/tree";
import { BRANCH_STYLES } from "@/lib/branch-colors";
import { branchForFirstName } from "@/lib/branch-colors";

export type TreeStats = {
  total: number;
  living: number;
  deceased: number;
  branches: { label: string; firstName: string; count: number; color: string }[];
};

function countSubtree(node: D3TreeNode): { total: number; living: number; deceased: number } {
  let total = 1;
  let living = node.data.isDeceased ? 0 : 1;
  let deceased = node.data.isDeceased ? 1 : 0;
  for (const c of node.children ?? []) {
    const sub = countSubtree(c);
    total += sub.total;
    living += sub.living;
    deceased += sub.deceased;
  }
  return { total, living, deceased };
}

export function computeTreeStats(root: D3TreeNode): TreeStats {
  const main = countSubtree(root);
  const branches: TreeStats["branches"] = [];

  for (const child of root.children ?? []) {
    const key = branchForFirstName(child.data.firstName);
    const styleKey = key ?? "mohammed";
    const sub = countSubtree(child);
    branches.push({
      label: BRANCH_STYLES[styleKey].label,
      firstName: child.data.firstName,
      count: sub.total,
      color: BRANCH_STYLES[styleKey].stroke,
    });
  }

  return {
    total: main.total,
    living: main.living,
    deceased: main.deceased,
    branches,
  };
}