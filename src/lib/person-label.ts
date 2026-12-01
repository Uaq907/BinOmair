export type PersonLabelInput = {
  firstName: string;
  father?: { firstName: string } | null;
  fatherNameText?: string | null;
  treeDisplayName?: string | null;
};

export function personDisplayLabel(p: PersonLabelInput) {
  if (p.treeDisplayName?.trim()) return p.treeDisplayName.trim();
  const father = p.father?.firstName ?? p.fatherNameText?.trim();
  if (father) return `${p.firstName} بن ${father}`;
  return p.firstName;
}