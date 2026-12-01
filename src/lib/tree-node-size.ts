/** أبعاد الكبسولات — يجب أن تطابق FamilyTree */
export function nodeWidth(
  name: string,
  isRoot: boolean,
  tier: "main" | "normal" = "normal",
) {
  if (isRoot) return Math.min(180, Math.max(148, name.length * 9 + 40));
  const pad = tier === "main" ? 36 : 28;
  const base = Math.max(52, name.length * 10 + pad);
  return Math.min(base, tier === "main" ? 120 : 196);
}

export function nodeHeight(isRoot: boolean, isMain: boolean, deceased: boolean) {
  if (isRoot) return 98;
  if (deceased) return 44;
  if (isMain) return 38;
  return 34;
}

export function tierForDepth(depth: number, isRoot: boolean): "main" | "normal" {
  if (isRoot) return "main";
  return depth === 1 ? "main" : "normal";
}