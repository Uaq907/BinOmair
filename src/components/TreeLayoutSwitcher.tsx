"use client";

import { TREE_LAYOUT_OPTIONS, type TreeLayoutStyle } from "@/lib/tree-layout-styles";

type Props = {
  value: TreeLayoutStyle;
  onChange: (next: TreeLayoutStyle) => void;
  disabled?: boolean;
};

export default function TreeLayoutSwitcher({ value, onChange, disabled }: Props) {
  return (
    <label
      className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#c9a227]/50 px-2 py-1.5 md:gap-2 md:px-3 md:py-2"
      style={{
        background: "linear-gradient(180deg, #faf8f4 0%, #ebe4d8 55%, #e2d9cc 100%)",
      }}
      title="طريقة عرض الشجرة"
    >
      <span className="hidden text-[10px] font-semibold text-[#3d3428] sm:inline md:text-xs">
        طريقة عرض الشجرة
      </span>
      <select
        className="max-w-[9.5rem] bg-transparent text-xs font-semibold text-[#1a2f4d] outline-none md:max-w-none md:text-sm"
        value={value}
        disabled={disabled}
        aria-label="طريقة عرض الشجرة"
        onChange={(e) => onChange(e.target.value as TreeLayoutStyle)}
      >
        {TREE_LAYOUT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label.replace(/\s*\(.+\)\s*$/, "")}
          </option>
        ))}
      </select>
    </label>
  );
}