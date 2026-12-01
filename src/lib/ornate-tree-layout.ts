import * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";

/** زاوية d3 (x) بحيث تظهر العقدة أعلى / يسار / يمين بعد counter-rotation في FamilyTree */
const SECTOR_CENTER: Record<BranchKey, number> = {
  center: 0,
  mohammed: 0,
  ali: (3 * Math.PI) / 2,
  khalifa: Math.PI / 2,
};

const SECTOR_WIDTH = (Math.PI * 2) / 3 - 0.1;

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

/** تخطيط ثلاث قطاعات: محمد أعلى، علي يسار، خليفة يمين — مطابق للمخطط المرجعي */
export function layoutOrnateThreeBranches(
  root: d3.HierarchyNode<D3TreeNode>,
  levelGap: number,
  maxRadius: number,
  separation: (
    a: d3.HierarchyPointNode<D3TreeNode>,
    b: d3.HierarchyPointNode<D3TreeNode>,
  ) => number,
): d3.HierarchyPointNode<D3TreeNode> {
  const pointRoot = root as d3.HierarchyPointNode<D3TreeNode>;
  pointRoot.x = 0;
  pointRoot.y = 0;

  const mains = root.children ?? [];
  const singleBranch = mains.length === 1;

  for (const main of mains) {
    const branch = branchForFirstName(main.data.data.firstName) ?? "mohammed";
    const center = SECTOR_CENTER[branch];
    const wedge = singleBranch ? Math.PI * 1.15 : SECTOR_WIDTH;

    const sub = d3.hierarchy(main.data, (d) => d.children);
    const tree = d3
      .tree<D3TreeNode>()
      .size([wedge, Math.max(maxRadius - levelGap, levelGap * 2)])
      .separation((a, b) =>
        separation(
          a as d3.HierarchyPointNode<D3TreeNode>,
          b as d3.HierarchyPointNode<D3TreeNode>,
        ),
      );
    tree(sub);

    sub.each((d) => {
      const global = findNode(root, d.data.id);
      if (!global) return;
      const gn = global as d3.HierarchyPointNode<D3TreeNode>;
      const pt = d as d3.HierarchyPointNode<D3TreeNode>;
      if (d.depth === 0) {
        gn.x = center;
        gn.y = levelGap;
      } else {
        gn.x = center - wedge / 2 + pt.x;
        gn.y = pt.y + levelGap;
      }
    });
  }

  return pointRoot;
}