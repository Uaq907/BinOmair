import type { D3TreeNode } from "@/lib/tree";
import type { LayoutBounds } from "@/lib/layout-bounds";
import { defaultExplorationCollapsed } from "@/lib/tree-ui";

export type ViewportSize = { w: number; h: number };

export function projectedLabelPx(bounds: LayoutBounds, viewport: ViewportSize, baseFontPx = 20): number {
  const fitRatio = Math.max(bounds.width / viewport.w, bounds.height / viewport.h);
  const containScale = fitPaddingFor(viewport) / fitRatio;
  return baseFontPx * containScale;
}

function fitPaddingFor(viewport: ViewportSize, fullCanvas = false): number {
  if (fullCanvas) {
    if (viewport.w < 640) return 0.94;
    return 0.92;
  }
  if (viewport.w < 640) return 0.9;
  if (viewport.w < 1024) return 0.82;
  return 0.76;
}

/** طي الأجيال العميقة عند أول فتح — الشكل العمودي يبقى مقروءاً */
export function resolveInitialCollapsed(
  root: D3TreeNode,
  _viewport: ViewportSize,
  _canEdit: boolean,
): Set<string> {
  return defaultExplorationCollapsed(root);
}

/** العرض الأفقي (ملصق): الجذر في وسط الشاشة وتكبير واضح للأسماء مع امتداد الفروع خارج الإطار */
export function computePosterHubTransform(
  rootX: number,
  rootY: number,
  viewport: ViewportSize,
  centerX: number,
  centerY: number,
): { x: number; y: number; k: number } {
  const hubY = centerY + Math.min(48, viewport.h * 0.06);
  let k = 0.58;
  if (viewport.w < 640) k = 0.44;
  else if (viewport.w < 900) k = 0.5;
  else if (viewport.w < 1200) k = 0.54;
  else if (viewport.w >= 1440) k = 0.62;
  return {
    k,
    x: centerX - rootX * k,
    y: hubY - rootY * k,
  };
}

/** عند فتح الصفحة: جذر العائلة في وسط الشاشة مع تكبير معتدل لبقية الفروع خارج الإطار */
export function computeRootCenterTransform(
  rootX: number,
  rootY: number,
  viewport: ViewportSize,
  centerX: number,
  centerY: number,
): { x: number; y: number; k: number } {
  let k = 0.56;
  if (viewport.w < 640) k = 0.46;
  else if (viewport.w < 900) k = 0.5;
  else if (viewport.w >= 1440) k = 0.6;
  return {
    k,
    x: centerX - rootX * k,
    y: centerY - rootY * k,
  };
}

export function computeFitTransform(
  bounds: LayoutBounds,
  viewport: ViewportSize,
  offsetX: number,
  offsetY: number,
  fullCanvas = false,
): { x: number; y: number; k: number } {
  const pad = fitPaddingFor(viewport, fullCanvas);
  const kMin = viewport.w < 768 ? 0.3 : 0.38;
  const kMax = viewport.w < 768 ? 3.2 : 4.5;

  if (fullCanvas) {
    const kFit = Math.min(
      (viewport.w * pad) / Math.max(bounds.width, 1),
      (viewport.h * pad) / Math.max(bounds.height, 1),
    );
    /** لا نرفع k فوق ما يلزم لعرض الشجرة — سقف 0.06 كان يُبقي المحتوى خارج الإطار */
    const kFloor = viewport.w < 768 ? 0.012 : 0.02;
    const k = Math.min(Math.max(kFit, kFloor), kMax);
    const midX = bounds.x + bounds.width / 2;
    const midY = bounds.y + bounds.height / 2;
    return {
      k,
      x: offsetX - midX * k,
      y: offsetY - midY * k,
    };
  }

  const fitRatio = Math.max(bounds.width / viewport.w, bounds.height / viewport.h, 0.001);
  const kFit = pad / fitRatio;
  const k = Math.min(Math.max(kFit, kMin), kMax);
  const midX = bounds.x + bounds.width / 2;
  const midY = bounds.y + bounds.height / 2;
  return {
    k,
    x: offsetX - midX * k,
    y: offsetY - midY * k,
  };
}

/** حدود مرنة — السماح بسحب الشجرة بحرية مع هامش كبير حول المحتوى */
export function constrainPanTransform(
  transform: { x: number; y: number; k: number },
  viewport: ViewportSize,
  bounds: LayoutBounds,
): { x: number; y: number; k: number } {
  const k = transform.k;
  const span = Math.max(bounds.width, bounds.height, viewport.w, viewport.h);
  const slack = span * 2.5;
  const minX = bounds.x - slack;
  const maxX = bounds.x + bounds.width + slack;
  const minY = bounds.y - slack;
  const maxY = bounds.y + bounds.height + slack;
  let { x, y } = transform;

  const txMin = -k * maxX + 40;
  const txMax = viewport.w - k * minX - 40;
  const tyMin = -k * maxY + 40;
  const tyMax = viewport.h - k * minY - 40;

  x = Math.max(txMin, Math.min(txMax, x));
  y = Math.max(tyMin, Math.min(tyMax, y));

  return { x, y, k };
}

/** ضغط المسافات العمودية عند كثرة الإخوة — دون تصغير الخط */
export function dynamicLevelGapMultiplier(
  siblingMax: number,
  depthMax: number,
  viewport: ViewportSize,
  cartesian = false,
): number {
  let m = 1;
  if (siblingMax > 10) m *= cartesian ? 0.99 : 0.94;
  if (siblingMax > 16) m *= cartesian ? 0.98 : 0.92;
  if (depthMax > 6) m *= cartesian ? 0.99 : 0.96;
  if (viewport.w < 768) m *= 0.94;
  if (cartesian && viewport.w >= 768) m *= 0.9;
  return m;
}