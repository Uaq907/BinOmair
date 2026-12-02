import type { D3TreeNode, TreePerson } from "@/lib/tree";
import { displayFirstName, toD3Hierarchy, buildForest } from "@/lib/tree";

export type TreePersonRow = TreePerson & { childCount?: number };

export function countDirectChildren(fatherId: string, people: TreePersonRow[]): number {
  return people.filter((p) => p.fatherId === fatherId).length;
}

/** يضيف childCount ويقصّ الشجرة لعمق أقصى مع إبقاء عقدة تحميل */
export function buildLazyD3Tree(
  people: TreePersonRow[],
  maxVisibleDepth = 4,
): D3TreeNode | null {
  const withCounts = people.map((p) => ({
    ...p,
    childCount: countDirectChildren(p.id, people),
  }));
  const root = toD3Hierarchy(buildForest(withCounts));
  if (!root) return null;
  return pruneLazyDepth(root, 0, maxVisibleDepth, withCounts);
}

function pruneLazyDepth(
  node: D3TreeNode,
  depth: number,
  maxDepth: number,
  people: TreePersonRow[],
): D3TreeNode {
  const childCount =
    node.data.childCount ??
    people.filter((p) => p.fatherId === node.data.id).length;

  if (depth >= maxDepth && childCount > 0) {
    return {
      ...node,
      children: undefined,
      data: { ...node.data, lazyUnloaded: true, childCount } as TreePerson & {
        lazyUnloaded?: boolean;
        childCount?: number;
      },
    };
  }

  const kids = node.children ?? [];
  if (!kids.length) return node;

  return {
    ...node,
    children: kids.map((c) => pruneLazyDepth(c, depth + 1, maxDepth, people)),
    data: { ...node.data, childCount } as typeof node.data,
  };
}

export function mergeChildrenIntoTree(
  root: D3TreeNode,
  parentId: string,
  children: D3TreeNode[],
): D3TreeNode {
  const attach = (node: D3TreeNode): D3TreeNode => {
    if (node.id === parentId) {
      const merged = [...(node.children ?? []), ...children];
      const byId = new Map<string, D3TreeNode>();
      for (const c of merged) byId.set(c.id, c);
      const unique = [...byId.values()].sort(
        (a, b) => (a.data.siblingOrder ?? 0) - (b.data.siblingOrder ?? 0),
      );
      return {
        ...node,
        children: unique.length ? unique : undefined,
        data: { ...node.data, lazyUnloaded: false } as TreePerson,
      };
    }
    if (!node.children?.length) return node;
    return { ...node, children: node.children.map(attach) };
  };
  return attach(root);
}

export function personRowToD3Node(p: TreePersonRow): D3TreeNode {
  return {
    id: p.id,
    name: displayFirstName(p),
    data: p,
    children: undefined,
  };
}

export function appendChildToTree(
  root: D3TreeNode,
  parentId: string,
  child: D3TreeNode,
): D3TreeNode {
  return mergeChildrenIntoTree(root, parentId, [child]);
}

export function findNodeInTree(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findNodeInTree(c, id);
    if (f) return f;
  }
  return null;
}