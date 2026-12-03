import type { BranchKey } from "@/lib/branch-colors";

type XY = { x: number; y: number };

const ORIENT: Record<Exclude<BranchKey, "center">, "vertical" | "horizontal"> = {
  mohammed: "vertical",
  ali: "horizontal",
  khalifa: "horizontal",
};

/** روابط متعامدة (أنبوب ذهبي) — أب→ابن مباشر فقط، بلا تقاطع منحنيات */
export function posterOrthogonalBranchLink(
  source: XY,
  target: XY,
  branch: BranchKey,
  sourceDepth: number,
): string {
  const sx = source.x;
  const sy = source.y;
  const tx = target.x;
  const ty = target.y;
  const dx = tx - sx;
  const dy = ty - sy;

  if (Math.hypot(dx, dy) < 1.5) {
    return `M${sx},${sy} L${tx},${ty}`;
  }

  const verticalPrimary =
    branch === "mohammed" ||
    branch === "center" ||
    (sourceDepth === 0 && Math.abs(dy) >= Math.abs(dx) * 0.85);

  if (sourceDepth === 0) {
    const elbowY = sy + dy * 0.32;
    const elbowX = sx + dx * 0.68;
    if (verticalPrimary) return `M${sx},${sy} V${elbowY} H${tx} V${ty}`;
    return `M${sx},${sy} H${elbowX} V${ty} H${tx}`;
  }

  if (verticalPrimary) {
    const midY = sy + dy * 0.5;
    return `M${sx},${sy} V${midY} H${tx} V${ty}`;
  }

  const midX = sx + dx * 0.5;
  return `M${sx},${sy} H${midX} V${ty}`;
}

/** منحنيات — للاستخدام خارج العرض الأفقى المرجعي */
export function ornateBranchLink(source: XY, target: XY, branch: BranchKey): string {
  return posterOrthogonalBranchLink(source, target, branch, 0);
}

export function classicVerticalLink(source: XY, target: XY): string {
  const midY = (source.y + target.y) / 2;
  return `M${source.x},${source.y} V${midY} H${target.x} V${target.y}`;
}

/** رابط منحني بين عقدتين في التخطيط القطبي (x زاوية، y نصف قطر) */
export function ornateRadialLink(
  source: { x: number; y: number },
  target: { x: number; y: number },
  polarToScreen: (x: number, y: number) => { x: number; y: number },
): string {
  const s = polarToScreen(source.x, source.y);
  const t = polarToScreen(target.x, target.y);
  const cx = s.x + (t.x - s.x) * 0.45;
  const cy = s.y + (t.y - s.y) * 0.55;
  return `M${s.x},${s.y} Q${cx},${cy} ${t.x},${t.y}`;
}