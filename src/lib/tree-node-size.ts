/** أبعاد الكبسولات — يجب أن تطابق FamilyTree */
export function nodeWidth(
  name: string,
  isRoot: boolean,
  tier: "main" | "normal" = "normal",
) {
  if (isRoot) return Math.min(300, Math.max(232, name.length * 13.5 + 64));
  const pad = tier === "main" ? 64 : 48;
  const base = Math.max(96, name.length * (tier === "main" ? 17 : 16) + pad);
  return Math.min(base, tier === "main" ? 210 : 328);
}

export function nodeHeight(isRoot: boolean, isMain: boolean, deceased: boolean) {
  if (isRoot) return 156;
  if (deceased) return 64;
  if (isMain) return 62;
  return 56;
}

export function tierForDepth(depth: number, isRoot: boolean): "main" | "normal" {
  if (isRoot) return "main";
  return depth === 1 ? "main" : "normal";
}