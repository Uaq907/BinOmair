"use client";

import type { FamilyTreeHandle } from "@/components/FamilyTree";
import type { ReactNode, RefObject } from "react";

type Props = {
  treeRef: RefObject<FamilyTreeHandle | null>;
  onFullscreen: () => void;
};

export default function TreeToolbar({ treeRef, onFullscreen }: Props) {
  return (
    <div
      className="z-20 flex shrink-0 flex-wrap items-center justify-start gap-2 border-b border-[#d4af37]/20 px-3 py-2 md:px-5"
      style={{ background: "linear-gradient(180deg,#f7f2ea 0%,#efe8dc 100%)" }}
    >
      <ParchmentBtn label="تكبير +" onClick={() => treeRef.current?.zoomIn()} />
      <ParchmentBtn label="ملاءمة الشاشة" onClick={() => treeRef.current?.fitView()} />
      <ParchmentBtn label="تصغير −" onClick={() => treeRef.current?.zoomOut()} />
      <ParchmentBtn label="ملء الشاشة" onClick={onFullscreen} icon={<FullscreenIcon />} />
    </div>
  );
}

function ParchmentBtn({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-lg border border-[#c9baa8] px-2.5 py-1.5 text-xs font-semibold text-[#3d3428] shadow-sm transition hover:brightness-[1.02] md:text-sm"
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