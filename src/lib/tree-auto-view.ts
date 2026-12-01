import type { D3TreeNode } from "@/lib/tree";
import {
  applyCollapsed,
  buildDefaultCollapsedSet,
  maxDepth,
  maxSiblingCount,
} from "@/lib/tree-ui";
import type { LayoutBounds } from "@/lib/layout-bounds";

export type ViewportSize = { w: number; h: number };

/** تقدير حجم الشجرة الظاهرة لتوليف عمق الطي والملاءمة */
function estimateTreeSpan(root: D3TreeNode): { w: number; h: number } {
  const depth = Math.max(1, maxDepth(root));
  const siblings = Math.max(3, maxSiblingCount(root));
  const levelGap = Math.round(
    Math.max(110, Math.min(190, 105 + depth * 4.2 + siblings * 1.5)),
  );
  const stem = levelGap * 1.38;
  const tierSpread = siblings * levelGap * 0.55;
  const w = stem * 2.35 + tierSpread * 1.8 + 240;
  const h = stem * 2.1 + levelGap * (depth + 0.5) + tierSpread * 0.45 + 200;
  return { w, h };
}

export function projectedLabelPx(bounds: LayoutBounds, viewport: ViewportSize, baseFontPx = 20): number {
  const fitRatio = Math.max(bounds.width / viewport.w, bounds.height / viewport.h);
  const containScale = fitPaddingFor(viewport) / fitRatio;
  return baseFontPx * containScale;
}

function fitPaddingFor(viewport: ViewportSize, fullCanvas = false): number {
  if (fullCanvas) {
    if (viewport.w < 640) return 0.9;
    return 0.86;
  }
  if (viewport.w < 640) return 0.9;
  if (viewport.w < 1024) return 0.82;
  return 0.76;
}

const MIN_SCREEN_FONT = 12;
const MIN_SCREEN_FONT_MOBILE = 11.2;

/** عمق الطي الابتدائي: كل الشجرة تُعرض مقروءة دون ضغط المستخدم على ملاءمة */
export function resolveInitialCollapsed(
  root: D3TreeNode,
  viewport: ViewportSize,
  canEdit: boolean,
): Set<string> {
  const minFont = viewport.w < 768 ? MIN_SCREEN_FONT_MOBILE : MIN_SCREEN_FONT;
  const maxDepthTry = canEdit ? 5 : 4;
  const minDepth = viewport.w >= 1024 ? 3 : 2;

  for (let depth = maxDepthTry; depth >= minDepth; depth--) {
    const collapsed = buildDefaultCollapsedSet(root, depth);
    const display = applyCollapsed(root, collapsed);
    const span = estimateTreeSpan(display);
    const bounds = { x: 0, y: 0, width: span.w, height: span.h };
    if (projectedLabelPx(bounds, viewport, 20) >= minFont) {
      return collapsed;
    }
  }
  return buildDefaultCollapsedSet(root, minDepth);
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
    const kFloor = viewport.w < 768 ? 0.78 : 0.82;
    const k = Math.min(Math.max(kFit, kFloor), 1.04, kMax);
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