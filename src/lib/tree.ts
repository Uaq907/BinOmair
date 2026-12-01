export type TreePerson = {
  id: string;
  firstName: string;
  displayName?: string;
  treeDisplayName?: string | null;
  gender: "MALE" | "FEMALE";
  isDeceased: boolean;
  isTreeRoot: boolean;
  photoUrl: string | null;
  showPhotoPublic: boolean;
  fatherId: string | null;
  motherId: string | null;
};

export type TreeNode = TreePerson & {
  children: TreeNode[];
};

export type D3TreeNode = {
  id: string;
  name: string;
  data: TreePerson;
  children?: D3TreeNode[];
};

export function displayFirstName(p: TreePerson) {
  if (p.isTreeRoot) return p.treeDisplayName ?? p.displayName ?? p.firstName;
  return p.firstName;
}

export function buildForest(people: TreePerson[]): TreeNode[] {
  const byId = new Map(
    people.map((p) => [p.id, { ...p, children: [] as TreeNode[] }]),
  );
  const rootPerson = people.find((p) => p.isTreeRoot);
  if (!rootPerson) return [];

  for (const p of people) {
    if (p.id === rootPerson.id) continue;
    if (p.fatherId && byId.has(p.fatherId)) {
      byId.get(p.fatherId)!.children.push(byId.get(p.id)!);
    }
  }

  const MAIN_BRANCH_ORDER = ["محمد", "علي", "خليفة"];
  const mainBranchRank = (name: string) => {
    const i = MAIN_BRANCH_ORDER.indexOf(name);
    return i === -1 ? 99 : i;
  };

  const sortChildren = (node: TreeNode) => {
    const useMainOrder =
      node.id === rootPerson.id || node.firstName === "محمد";
    node.children.sort((a, b) => {
      if (useMainOrder) {
        const da = mainBranchRank(a.firstName);
        const db = mainBranchRank(b.firstName);
        if (da !== db) return da - db;
      }
      return a.firstName.localeCompare(b.firstName, "ar");
    });
    node.children.forEach((c) => sortChildren(c));
  };

  const rootNode = byId.get(rootPerson.id)!;
  sortChildren(rootNode);
  return [rootNode];
}

export function toD3Hierarchy(roots: TreeNode[]): D3TreeNode | null {
  if (roots.length === 0) return null;

  const mapNode = (n: TreeNode): D3TreeNode => ({
    id: n.id,
    name: displayFirstName(n),
    data: n,
    children: n.children.length ? n.children.map(mapNode) : undefined,
  });

  if (roots.length === 1) return mapNode(roots[0]);

  const syntheticRoot: D3TreeNode = {
    id: "__virtual_root__",
    name: "شجرة العائلة",
    data: {
      id: "__virtual_root__",
      firstName: "العائلة",
      displayName: "شجرة العائلة",
      gender: "MALE",
      isDeceased: false,
      isTreeRoot: true,
      photoUrl: null,
      showPhotoPublic: true,
      fatherId: null,
      motherId: null,
    },
    children: roots.map(mapNode),
  };
  return syntheticRoot;
}

export function filterTreeBySearch(root: D3TreeNode | null, query: string): D3TreeNode | null {
  if (!root || !query.trim()) return root;
  const q = query.trim().toLowerCase();

  const filterNode = (node: D3TreeNode): D3TreeNode | null => {
    const nameMatch = node.name.toLowerCase().includes(q);
    const kids = (node.children ?? [])
      .map(filterNode)
      .filter((x): x is D3TreeNode => x !== null);
    if (nameMatch || kids.length) {
      return { ...node, children: kids.length ? kids : undefined };
    }
    return null;
  };

  return filterNode(root);
}