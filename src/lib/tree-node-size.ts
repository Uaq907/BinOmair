/** أبعاد الكبسولات — يجب أن تطابق FamilyTree */
export function nodeWidth(
  name: string,
  isRoot: boolean,
  tier: "main" | "normal" = "normal",
) {
  if (isRoot) return Math.min(268, Math.max(210, name.length * 12.5 + 58));
  const pad = tier === "main" ? 54 : 42;
  const base = Math.max(84, name.length * 15 + pad);
  return Math.min(base, tier === "main" ? 180 : 300);
}

export function nodeHeight(isRoot: boolean, isMain: boolean, deceased: boolean) {
  if (isRoot) return 130;
  if (deceased) return 58;
  if (isMain) return 54;
  return 50;
}

export function tierForDepth(depth: number, isRoot: boolean): "main" | "normal" {
  if (isRoot) return "main";
  return depth === 1 ? "main" : "normal";
}