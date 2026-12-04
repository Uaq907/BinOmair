import type { D3TreeNode } from "@/lib/tree";

export type DetachedPersonSummary = {
  id: string;
  firstName: string;
  fatherId: string | null;
  reason: "not_in_tree" | "missing_father_link";
};

export function collectTreePersonIds(root: D3TreeNode | null): Set<string> {
  const ids = new Set<string>();
  if (!root) return ids;
  const walk = (n: D3TreeNode) => {
    ids.add(n.id);
    for (const c of n.children ?? []) walk(c);
  };
  walk(root);
  return ids;
}

export function findDetachedPersons(
  root: D3TreeNode | null,
  people: {
    id: string;
    firstName: string;
    fatherId: string | null;
    isTreeRoot: boolean;
  }[],
): DetachedPersonSummary[] {
  const inTree = collectTreePersonIds(root);
  const byId = new Set(people.map((p) => p.id));
  const out: DetachedPersonSummary[] = [];

  for (const p of people) {
    if (p.isTreeRoot) continue;
    if (!inTree.has(p.id)) {
      const fatherMissing =
        p.fatherId !== null && !byId.has(p.fatherId);
      out.push({
        id: p.id,
        firstName: p.firstName,
        fatherId: p.fatherId,
        reason: fatherMissing ? "missing_father_link" : "not_in_tree",
      });
    }
  }

  out.sort((a, b) => a.firstName.localeCompare(b.firstName, "ar"));
  return out;
}