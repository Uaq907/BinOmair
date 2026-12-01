/** أبعاد الكبسولات — يجب أن تطابق FamilyTree */
export function nodeWidth(
  name: string,
  isRoot: boolean,
  tier: "main" | "normal" = "normal",
) {
  if (isRoot) return Math.min(300, Math.max(232, name.length * 13.5 + 64));
  const pad = tier === "main" ? 58 : 46;
  const base = Math.max(92, name.length * 16 + pad);
  return Math.min(base, tier === "main" ? 196 : 320);
}

export function nodeHeight(isRoot: boolean, isMain: boolean, deceased: boolean) {
  if (isRoot) return 148;
  if (deceased) return 62;
  if (isMain) return 58;
  return 54;
}

export function tierForDepth(depth: number, isRoot: boolean): "main" | "normal" {
  if (isRoot) return "main";
  return depth === 1 ? "main" : "normal";
}