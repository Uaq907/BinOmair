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

export type FamilyTarget = { x: number; y: number; halfH: number; halfW?: number };

/** مسافة بين ابنين تعني فرعين مختلفين — لا يُجمعان في قضيب واحد */
const FAMILY_SPLIT_GAP = 720;

function verticalFamilyBracket(
  source: XY,
  targets: FamilyTarget[],
  sourceHalfH: number,
  down: boolean,
): string {
  const sy = source.y + (down ? sourceHalfH : -sourceHalfH);
  const ends = targets.map((target) => target.y + (down ? -target.halfH : target.halfH));
  const limit = down ? Math.min(...ends) : Math.max(...ends);
  const avgDy =
    targets.reduce((sum, target) => sum + (target.y - source.y), 0) / targets.length;
  let rail = sy + (down ? 1 : -1) * Math.max(18, Math.abs(avgDy) * 0.42);
  if (down) rail = Math.min(rail, limit - 8);
  else rail = Math.max(rail, limit + 8);
  if (down && rail < sy + 6) rail = Math.min(sy + 6, limit - 4);
  if (!down && rail > sy - 6) rail = Math.max(sy - 6, limit + 4);
  const xs = targets.map((target) => target.x);
  const left = Math.min(source.x, ...xs);
  const right = Math.max(source.x, ...xs);
  let path = `M${source.x},${sy} V${rail}`;
  if (right - left > 0.5) path += ` M${left},${rail} H${right}`;
  for (const target of targets) {
    const end = target.y + (down ? -target.halfH : target.halfH);
    path += ` M${target.x},${rail} V${end}`;
  }
  return path;
}

function horizontalFamilyBracket(
  source: XY,
  targets: FamilyTarget[],
  sourceHalfW: number,
  rightward: boolean,
): string {
  const sx = source.x + (rightward ? sourceHalfW : -sourceHalfW);
  const ends = targets.map((target) => {
    const half = target.halfW ?? target.halfH;
    return target.x + (rightward ? -half : half);
  });
  const limit = rightward ? Math.min(...ends) : Math.max(...ends);
  const avgDx =
    targets.reduce((sum, target) => sum + (target.x - source.x), 0) / targets.length;
  let rail = sx + (rightward ? 1 : -1) * Math.max(18, Math.abs(avgDx) * 0.42);
  if (rightward) rail = Math.min(rail, limit - 8);
  else rail = Math.max(rail, limit + 8);
  const ys = targets.map((target) => target.y);
  const top = Math.min(source.y, ...ys);
  const bottom = Math.max(source.y, ...ys);
  let path = `M${sx},${source.y} H${rail}`;
  if (bottom - top > 0.5) path += ` M${rail},${top} V${bottom}`;
  for (const target of targets) {
    const half = target.halfW ?? target.halfH;
    const end = target.x + (rightward ? -half : half);
    path += ` M${rail},${target.y} H${end}`;
  }
  return path;
}

/**
 * قوس واحد من الأب إلى أبنائه فقط.
 * الصف الأفقي ينزل أو يصعد، والعمود يذهب جانبياً، بلا امتداد إلى أبناء الأخ.
 */
export function familyBracket(
  source: XY,
  targets: FamilyTarget[],
  sourceHalfH: number,
  sourceHalfW = 0,
): string {
  if (!targets.length) return "";
  const ys = targets.map((target) => target.y);
  const xs = targets.map((target) => target.x);
  const ySpread = Math.max(...ys) - Math.min(...ys);
  const xSpread = Math.max(...xs) - Math.min(...xs);
  const avgDy = ys.reduce((sum, y) => sum + y, 0) / ys.length - source.y;
  const avgDx = xs.reduce((sum, x) => sum + x, 0) / xs.length - source.x;
  const asRow = ySpread <= 72 || (ySpread < xSpread && Math.abs(avgDy) > 16);
  if (asRow) return verticalFamilyBracket(source, targets, sourceHalfH, avgDy >= 0);
  return horizontalFamilyBracket(source, targets, sourceHalfW || sourceHalfH, avgDx >= 0);
}

/** @deprecated استخدم familyBracket — يبقى للنزول فقط */
export function classicFamilyBracket(
  source: XY,
  targets: { x: number; y: number; halfH: number }[],
  sourceHalfH: number,
): string {
  return familyBracket(source, targets, sourceHalfH);
}

function clusterByGap<T>(items: T[], coord: (item: T) => number, gap: number): T[][] {
  if (!items.length) return [];
  const sorted = [...items].sort((a, b) => coord(a) - coord(b));
  const groups: T[][] = [[sorted[0]!]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const cur = sorted[i]!;
    const last = groups[groups.length - 1]!;
    if (coord(cur) - coord(prev) > gap) groups.push([cur]);
    else last.push(cur);
  }
  return groups;
}

/**
 * يفصل أبناء الأب الواحد إلى مجموعات.
 * علي وخليفة (ابنا محمد) لا يُجمعان في قضيب واحد، وكذلك أي أخوين متباعدين.
 */
export function partitionFatherLinks<T>(
  links: T[],
  sourceId: (link: T) => string,
  sourceDepth: (link: T) => number,
  childName: (link: T) => string,
  childCoord: (link: T) => number,
  gap = FAMILY_SPLIT_GAP,
): T[][] {
  const byParent = new Map<string, T[]>();
  for (const link of links) {
    const id = sourceId(link);
    const list = byParent.get(id);
    if (list) list.push(link);
    else byParent.set(id, [link]);
  }

  const out: T[][] = [];
  for (const family of byParent.values()) {
    const depth = family[0] ? sourceDepth(family[0]) : 0;
    const names = new Set(family.map((link) => childName(link).trim()));
    const mainFork = depth === 1 && names.has("علي") && names.has("خليفة");
    if (mainFork) {
      const ali = family.filter((link) => childName(link).trim() === "علي");
      const khalifa = family.filter((link) => childName(link).trim() === "خليفة");
      const rest = family.filter((link) => {
        const name = childName(link).trim();
        return name !== "علي" && name !== "خليفة";
      });
      if (ali.length) out.push(ali);
      if (khalifa.length) out.push(khalifa);
      out.push(...clusterByGap(rest, childCoord, gap));
    } else {
      out.push(...clusterByGap(family, childCoord, gap));
    }
  }
  return out;
}

/**
 * قوس دائري من الأب إلى أبنائه فقط: شعاع ثم قوس على مدى زوايا الأبناء ثم نزول لكل ابن.
 */
export function radialFamilyBracket(
  source: { x: number; y: number },
  targets: { x: number; y: number }[],
  polarToScreen: (x: number, y: number) => XY,
): string {
  if (!targets.length) return "";
  if (targets.length === 1) {
    const only = targets[0]!;
    const from = polarToScreen(source.x, source.y);
    const to = polarToScreen(only.x, only.y);
    return `M${from.x},${from.y} L${to.x},${to.y}`;
  }
  const origin = targets[0]!.x;
  const norm = (angle: number) => {
    let delta = angle - origin;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return origin + delta;
  };
  const angled = targets
    .map((target) => ({ ...target, a: norm(target.x) }))
    .sort((a, b) => a.a - b.a);
  const a0 = angled[0]!.a;
  const a1 = angled[angled.length - 1]!.a;
  const avgR = angled.reduce((sum, target) => sum + target.y, 0) / angled.length;
  const railR = Math.max(12, source.y + (avgR - source.y) * 0.55);
  const mid = (a0 + a1) / 2;
  const hub = polarToScreen(source.x, source.y);
  const joint = polarToScreen(mid, railR);
  let path = `M${hub.x},${hub.y} L${joint.x},${joint.y}`;
  if (a1 - a0 > 0.03) {
    const p0 = polarToScreen(a0, railR);
    const p1 = polarToScreen(a1, railR);
    const span = a1 - a0;
    const large = Math.abs(span) > Math.PI ? 1 : 0;
    const sweep = span >= 0 ? 1 : 0;
    path += ` M${p0.x},${p0.y} A${railR},${railR} 0 ${large} ${sweep} ${p1.x},${p1.y}`;
  }
  for (const target of angled) {
    const from = polarToScreen(target.a, railR);
    const to = polarToScreen(target.a, target.y);
    path += ` M${from.x},${from.y} L${to.x},${to.y}`;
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