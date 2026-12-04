import type { BranchKey } from "@/lib/branch-colors";
import { capsuleLinkAnchors } from "@/lib/ornate-links";

type XY = { x: number; y: number };
type Size = { w: number; h: number };

/** مسار من الأب للابن فقط — حافلة أفقية في ممر الروابط (لا يمر فوق كبسولات الأعمام) */
export function designLabParentChildLink(
  parent: XY,
  child: XY,
  parentSize: Size,
  childSize: Size,
  _branch: BranchKey,
): string {
  const anchors = capsuleLinkAnchors(parent, child, parentSize, childSize);
  let { sx, sy, tx, ty } = anchors;

  if (child.y > parent.y + 2) {
    const busY = sy + Math.max(18, (ty - sy) * 0.42);
    return `M${sx},${sy} V${busY} H${tx} V${ty}`;
  }
  if (child.y < parent.y - 2) {
    const busY = sy - Math.max(18, (sy - ty) * 0.42);
    return `M${sx},${sy} V${busY} H${tx} V${ty}`;
  }

  const busX = sx + (tx - sx) * 0.5;
  return `M${sx},${sy} H${busX} V${ty} H${tx}`;
}