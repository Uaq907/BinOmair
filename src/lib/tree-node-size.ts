/** أبعاد الكبسولات — يجب أن تطابق FamilyTree */
export function nodeWidth(
  name: string,
  isRoot: boolean,
  tier: "main" | "normal" = "normal",
) {
  if (isRoot) return Math.min(228, Math.max(184, name.length * 11 + 52));
  const pad = tier === "main" ? 46 : 36;
  const base = Math.max(72, name.length * 13 + pad);
  return Math.min(base, tier === "main" ? 156 : 260);
}

export function nodeHeight(isRoot: boolean, isMain: boolean, deceased: boolean) {
  if (isRoot) return 118;
  if (deceased) return 54;
  if (isMain) return 48;
  return 44;
}

export function tierForDepth(depth: number, isRoot: boolean): "main" | "normal" {
  if (isRoot) return "main";
  return depth === 1 ? "main" : "normal";
}