import type { D3TreeNode } from "@/lib/tree";
import type { LayoutBounds } from "@/lib/layout-bounds";

export type ViewportSize = { w: number; h: number };

export function projectedLabelPx(bounds: LayoutBounds, viewport: ViewportSize, baseFontPx = 20): number {
  const fitRatio = Math.max(bounds.width / viewport.w, bounds.height / viewport.h);
  const containScale = fitPaddingFor(viewport) / fitRatio;
  return baseFontPx * containScale;
}

function fitPaddingFor(viewport: ViewportSize, fullCanvas = false): number {
  if (fullCanvas) {
    if (viewport.w < 640) return 0.92;
    return 0.9;
  }
  if (viewport.w < 640) return 0.9;
  if (viewport.w < 1024) return 0.82;
  return 0.76;
}

/** افتراضي: كل الفروع مفتوحة — الطي يدوي فقط عبر +/− */
export function resolveInitialCollapsed(
  _root: D3TreeNode,
  _viewport: ViewportSize,
  _canEdit: boolean,
): Set<string> {
  return new Set();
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
    const minX = bounds.x;
    const maxX = bounds.x + bounds.width;
    const minY = bounds.y;
    const maxY = bounds.y + bounds.height;
    const spanX = Math.max(Math.abs(minX), Math.abs(maxX), 160);
    const spanY = Math.max(Math.abs(minY), Math.abs(maxY), 160);
    const kFit = Math.min((viewport.w * pad) / (2 * spanX), (viewport.h * pad) / (2 * spanY));
    const kAbsMin = 0.06;
    const k =
      kFit < 0.42
        ? Math.min(Math.max(kFit, kAbsMin), kMax)
        : Math.min(Math.max(kFit, kAbsMin), viewport.w < 768 ? 1.0 : 1.04, kMax);
    return {
      k,
      x: offsetX,
      y: offsetY,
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

/** يمنع الانجراف إلى الفراغ حول الشجرة عند السحب أو التكبير */
export function constrainPanTransform(
  transform: { x: number; y: number; k: number },
  viewport: ViewportSize,
  bounds: LayoutBounds,
): { x: number; y: number; k: number } {
  const k = transform.k;
  const minX = bounds.x;
  const maxX = bounds.x + bounds.width;
  const minY = bounds.y;
  const maxY = bounds.y + bounds.height;
  const m = 20;

  let { x, y } = transform;

  const txMin = m - k * minX;
  const txMax = viewport.w - m - k * maxX;
  const tyMin = m - k * minY;
  const tyMax = viewport.h - m - k * maxY;

  if (txMin > txMax) {
    x = viewport.w / 2 - ((minX + maxX) / 2) * k;
  } else {
    x = Math.max(txMin, Math.min(txMax, x));
  }

  if (tyMin > tyMax) {
    y = viewport.h / 2 - ((minY + maxY) / 2) * k;
  } else {
    y = Math.max(tyMin, Math.min(tyMax, y));
  }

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
  if (cartesian && viewport.w >= 768) m *= 1.06;
  return m;
}