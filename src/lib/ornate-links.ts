import type { BranchKey } from "@/lib/branch-colors";

type XY = { x: number; y: number };

const ORIENT: Record<Exclude<BranchKey, "center">, "vertical" | "horizontal"> = {
  mohammed: "vertical",
  ali: "horizontal",
  khalifa: "horizontal",
};

/** نقاط على حافة الكبسولة — تقليل مرور الخط فوق الاسم */
export function capsuleLinkAnchors(
  source: XY,
  target: XY,
  sourceSize: { w: number; h: number },
  targetSize: { w: number; h: number },
): { sx: number; sy: number; tx: number; ty: number } {
  const dy = target.y - source.y;
  const dx = target.x - source.x;
  const vertical = Math.abs(dy) >= Math.abs(dx) * 0.52;
  if (vertical) {
    const down = dy > 0;
    return {
      sx: source.x,
      sy: source.y + (down ? sourceSize.h * 0.5 : -sourceSize.h * 0.5),
      tx: target.x,
      ty: target.y + (down ? -targetSize.h * 0.5 : targetSize.h * 0.5),
    };
  }
  const right = dx > 0;
  return {
    sx: source.x + (right ? sourceSize.w * 0.5 : -sourceSize.w * 0.5),
    sy: source.y,
    tx: target.x + (right ? -targetSize.w * 0.5 : targetSize.w * 0.5),
    ty: target.y,
  };
}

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
    const midY = sy + dy * 0.42;
    if (verticalPrimary) return `M${sx},${sy} V${midY} H${tx} V${ty}`;
    const midX = sx + dx * 0.42;
    return `M${sx},${sy} H${midX} V${ty} H${tx}`;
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

/**
 * قوس واحد من الأب إلى أبنائه فقط: ساق ثم قضيب ثم نزول لكل ابن.
 * لا يمتد القضيب إلى أبناء الأخ.
 */
export function classicFamilyBracket(
  source: XY,
  targets: { x: number; y: number; halfH: number }[],
  sourceHalfH: number,
): string {
  if (!targets.length) return "";
  const sy = source.y + sourceHalfH;
  const childY = targets[0]?.y ?? source.y;
  const tops = targets.map((target) => target.y - target.halfH);
  const minTop = Math.min(...tops);
  let rail = sy + Math.max(18, (childY - source.y) * 0.42);
  rail = Math.min(rail, minTop - 8);
  if (rail < sy + 8) rail = Math.min(sy + 8, minTop - 4);
  const xs = targets.map((target) => target.x);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  let path = `M${source.x},${sy} V${rail}`;
  if (right - left > 0.5) path += ` M${left},${rail} H${right}`;
  for (const target of targets) {
    path += ` M${target.x},${rail} V${target.y - target.halfH}`;
  }
  return path;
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