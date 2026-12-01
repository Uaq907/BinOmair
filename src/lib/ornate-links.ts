import type { BranchKey } from "@/lib/branch-colors";

type XY = { x: number; y: number };

const ORIENT: Record<Exclude<BranchKey, "center">, "vertical" | "horizontal"> = {
  mohammed: "vertical",
  ali: "horizontal",
  khalifa: "horizontal",
};

/** خط تفرع بزوايا قائمة — أب ثم حاف أفقي ثم ابن (مثل المرجع) */
export function ornateBranchLink(
  source: XY,
  target: XY,
  branch: BranchKey,
): string {
  const sx = source.x;
  const sy = source.y;
  const tx = target.x;
  const ty = target.y;
  if (branch === "center") {
    const mx = (sx + tx) / 2;
    const my = (sy + ty) / 2;
    return `M${sx},${sy} Q${mx},${my} ${tx},${ty}`;
  }

  const orient = ORIENT[branch];
  if (orient === "vertical") {
    const midY = (sy + ty) / 2;
    return `M${sx},${sy} L${sx},${midY} L${tx},${midY} L${tx},${ty}`;
  }
  const midX = (sx + tx) / 2;
  return `M${sx},${sy} L${midX},${sy} L${midX},${ty} L${tx},${ty}`;
}