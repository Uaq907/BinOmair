/** واجهة مشتركة بين عارض الشجرة الرئيسي ومختبر التصميم */
export type TreeViewHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  focusRoot: () => void;
  getSvgElement: () => SVGSVGElement | null;
  exportTreeImage: (
    mime: "image/png" | "image/jpeg",
    pixelRatio?: number,
  ) => Promise<{ dataUrl: string; width: number; height: number }>;
};