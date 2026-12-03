import type { LayoutBounds } from "@/lib/layout-bounds";

const SVG_NS = "http://www.w3.org/2000/svg";

export type TreeRasterExport = {
  dataUrl: string;
  width: number;
  height: number;
};

/** تصدير محتوى SVG كاملاً (كل العقد) دون قصّ منطقة العرض. */
export async function rasterizeTreeSvg(
  svg: SVGSVGElement,
  bounds: LayoutBounds,
  pixelRatio: number,
  mime: "image/png" | "image/jpeg" = "image/png",
  background = "#ebe4d8",
): Promise<TreeRasterExport> {
  const pad = 96;
  const x0 = bounds.x - pad;
  const y0 = bounds.y - pad;
  const w = bounds.width + pad * 2;
  const h = bounds.height + pad * 2;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  const zoomLayer = clone.querySelector(":scope > g");
  if (zoomLayer) zoomLayer.setAttribute("transform", "");

  clone.setAttribute("xmlns", SVG_NS);
  clone.setAttribute("viewBox", `${x0} ${y0} ${w} ${h}`);
  clone.setAttribute("width", String(Math.ceil(w * pixelRatio)));
  clone.setAttribute("height", String(Math.ceil(h * pixelRatio)));

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", String(x0));
  bg.setAttribute("y", String(y0));
  bg.setAttribute("width", String(w));
  bg.setAttribute("height", String(h));
  bg.setAttribute("fill", background);
  clone.insertBefore(bg, clone.firstChild);

  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  const img = new Image();
  img.decoding = "async";
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("svg rasterize failed"));
  });
  img.src = src;
  await loaded;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * pixelRatio);
  canvas.height = Math.ceil(h * pixelRatio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unsupported");
  if (mime === "image/jpeg") {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const quality = mime === "image/jpeg" ? 0.92 : undefined;
  const dataUrl = canvas.toDataURL(mime, quality);
  return { dataUrl, width: canvas.width, height: canvas.height };
}