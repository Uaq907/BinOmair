import { Noto_Sans_Arabic } from "next/font/google";

/** خط يُحمَّل فعلياً في الصفحة — لازم لنصوص SVG (لا تعتمد var(--font) داخل SVG) */
export const treeLabelFont = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["600", "700"],
  display: "swap",
});

export const TREE_LABEL_FONT_FAMILY = `${treeLabelFont.style.fontFamily}, Tahoma, Arial, sans-serif`;