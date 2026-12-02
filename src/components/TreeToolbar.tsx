"use client";

import type { FamilyTreeHandle } from "@/components/FamilyTree";
import TreeLayoutSwitcher from "@/components/TreeLayoutSwitcher";
import type { TreeLayoutStyle } from "@/lib/tree-layout-styles";
import type { ReactNode, RefObject } from "react";

type Props = {
  treeRef: RefObject<FamilyTreeHandle | null>;
  onFullscreen: () => void;
  layoutStyle?: TreeLayoutStyle;
  onLayoutStyleChange?: (style: TreeLayoutStyle) => void;
  showAddWizard?: boolean;
  onOpenWizard?: () => void;
  showGedcomExport?: boolean;
};

export default function TreeToolbar({
  treeRef,
  onFullscreen,
  layoutStyle,
  onLayoutStyleChange,
  showAddWizard,
  onOpenWizard,
  showGedcomExport,
}: Props) {
  return (
    <div
      className="z-20 flex shrink-0 items-center justify-start gap-1.5 overflow-x-auto border-b border-[#d4af37]/20 px-2 py-1.5 scrollbar-none md:flex-wrap md:gap-2 md:px-5 md:py-2"
      style={{ background: "linear-gradient(180deg,#f7f2ea 0%,#efe8dc 100%)" }}
    >
      <ParchmentBtn label="+" title="تكبير" onClick={() => treeRef.current?.zoomIn()} />
      <ParchmentBtn label="ملاءمة" title="ملاءمة الشاشة" onClick={() => treeRef.current?.fitView()} />
      <ParchmentBtn label="الأساس" title="العودة لأساس العائلة" onClick={() => treeRef.current?.focusRoot()} />
      {layoutStyle && onLayoutStyleChange && (
        <TreeLayoutSwitcher value={layoutStyle} onChange={onLayoutStyleChange} />
      )}
      {showAddWizard && onOpenWizard && (
        <ParchmentBtn label="إضافة" title="معالج الإضافة من الفروع" onClick={onOpenWizard} />
      )}
      {showGedcomExport && (
        <a
          href="/api/gedcom/export"
          className="flex shrink-0 items-center rounded-lg border border-[#c9baa8] px-2.5 py-2 text-xs font-semibold text-[#3d3428] md:text-sm"
          style={{
            background: "linear-gradient(180deg, #faf8f4 0%, #ebe4d8 55%, #e2d9cc 100%)",
          }}
        >
          GEDCOM
        </a>
      )}
      <ParchmentBtn label="−" title="تصغير" onClick={() => treeRef.current?.zoomOut()} />
      <ParchmentBtn label="ملء" title="ملء الشاشة" onClick={onFullscreen} icon={<FullscreenIcon />} />
    </div>
  );
}

function ParchmentBtn({
  label,
  title,
  onClick,
  icon,
  className = "",
}: {
  label: string;
  title?: string;
  onClick: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title ?? label}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-lg border border-[#c9baa8] px-2.5 py-2 text-xs font-semibold text-[#3d3428] shadow-sm transition hover:brightness-[1.02] md:px-3 md:text-sm ${className}`}
      style={{
        background: "linear-gradient(180deg, #faf8f4 0%, #ebe4d8 55%, #e2d9cc 100%)",
        boxShadow: "0 1px 3px rgba(60,45,30,0.12), inset 0 1px 0 rgba(255,255,255,0.85)",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

function FullscreenIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}