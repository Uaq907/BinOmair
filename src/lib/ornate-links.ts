import type { BranchKey } from "@/lib/branch-colors";

type XY = { x: number; y: number };

const ORIENT: Record<Exclude<BranchKey, "center">, "vertical" | "horizontal"> = {
  mohammed: "vertical",
  ali: "horizontal",
  khalifa: "horizontal",
};

/** منحنيات ناعمة مثل المخطط المرجعي (بدل زوايا قائمة) */
export function ornateBranchLink(source: XY, target: XY, branch: BranchKey): string {
  const sx = source.x;
  const sy = source.y;
  const tx = target.x;
  const ty = target.y;
  const dx = tx - sx;
  const dy = ty - sy;

  if (branch === "center" || Math.hypot(dx, dy) < 2) {
    const cx = sx + dx * 0.38;
    const cy = sy + dy * 0.62;
    return `M${sx},${sy} Q${cx},${cy} ${tx},${ty}`;
  }

  const orient = ORIENT[branch];
  if (orient === "vertical") {
    const c1y = sy + dy * 0.42;
    const c2y = sy + dy * 0.58;
    return `M${sx},${sy} C${sx},${c1y} ${tx},${c2y} ${tx},${ty}`;
  }

  const c1x = sx + dx * 0.42;
  const c2x = sx + dx * 0.58;
  return `M${sx},${sy} C${c1x},${sy} ${c2x},${ty} ${tx},${ty}`;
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