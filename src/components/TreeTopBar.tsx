"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import TreeLogo from "@/components/TreeLogo";
import { THEME } from "@/lib/branch-colors";

type BranchKey = "all" | "محمد" | "علي" | "خليفة";

type Props = {
  siteTitle: string;
  search: string;
  onSearch: (v: string) => void;
  branchView: BranchKey;
  onBranchView: (b: BranchKey) => void;
  showPhotos: boolean;
  onShowPhotos: (v: boolean) => void;
  onExport: (format: "png" | "jpeg" | "pdf") => void;
  showAdminLink?: boolean;
  backToAdmin?: boolean;
};

export default function TreeTopBar({
  siteTitle,
  search,
  onSearch,
  branchView,
  onBranchView,
  showPhotos,
  onShowPhotos,
  onExport,
  showAdminLink = false,
  backToAdmin = false,
}: Props) {
  return (
    <header
      className="relative z-30 shrink-0 overflow-visible border-b-2 text-white shadow-md"
      style={{
        borderColor: THEME.gold,
        background: `linear-gradient(180deg, #1a3050 0%, ${THEME.navy} 42%, #0c1828 100%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        aria-hidden
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)",
        }}
      />
      <div className="relative flex flex-wrap items-center gap-2 px-3 py-2.5 md:gap-3 md:px-5 lg:flex-nowrap lg:gap-4 lg:px-6">
        <div className="flex w-full shrink-0 items-center gap-2.5 sm:w-auto lg:order-1">
          <TreeLogo className="h-11 w-11 shrink-0 md:h-12 md:w-12" />
          <h1
            className="max-w-[9rem] font-[family-name:var(--font-title)] text-base font-bold leading-snug md:max-w-none md:text-[1.35rem]"
            style={{
              color: "#e8d5a3",
              textShadow: "0 1px 0 rgba(0,0,0,0.4), 0 0 18px rgba(212,175,55,0.22)",
            }}
          >
            {siteTitle}
          </h1>
        </div>

        <form
          className="w-full min-w-0 flex-1 basis-full lg:order-2 lg:max-w-xl"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="relative">
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden>
              <SearchIcon />
            </span>
            <input
              type="search"
              placeholder="ابحث عن اسم..."
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              className="w-full rounded-full border-0 bg-white py-2.5 pl-4 pr-10 text-sm text-gray-800 shadow-inner placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
            />
          </div>
        </form>

        <div className="flex shrink-0 items-center gap-1.5 lg:order-3">
          {backToAdmin && (
            <a
              href="/admin"
              className="flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
            >
              ← لوحة التحكم
            </a>
          )}
          {showAdminLink && !backToAdmin ? (
            <a
              href="/admin"
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
              style={{ background: "linear-gradient(180deg,#ecc85a 0%,#d4af37 45%,#9a7218 100%)" }}
            >
              <UserIcon />
              لوحة التحكم
            </a>
          ) : (
            !backToAdmin && (
              <a
                href="/admin/login"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
                style={{ background: "linear-gradient(180deg,#ecc85a 0%,#d4af37 45%,#9a7218 100%)" }}
              >
                <UserIcon />
                <span className="sm:hidden">دخول</span>
                <span className="hidden sm:inline">تسجيل الدخول</span>
              </a>
            )
          )}
        </div>

        {/* أقصى اليسار (في RTL): تبديل الشجرة + التصدير */}
        <div
          className="flex w-full shrink-0 flex-wrap items-center justify-start gap-1.5 border-t border-white/10 pt-2 sm:w-auto sm:border-0 sm:pt-0 lg:order-4"
          data-tree-export-group
        >
          <BranchSwitch value={branchView} onChange={onBranchView} showPhotos={showPhotos} onShowPhotos={onShowPhotos} />
          <ExportMenu onExport={onExport} className="md:hidden" />
          <div className="hidden items-center gap-1.5 md:flex">
            <OutlineBtn label="PNG" onClick={() => onExport("png")} />
            <OutlineBtn label="JPG" onClick={() => onExport("jpeg")} />
            <OutlineBtn label="PDF" onClick={() => onExport("pdf")} pdfBadge />
          </div>
        </div>
      </div>
    </header>
  );
}

function useDismissOnOutside(open: boolean, onClose: () => void, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, ref]);
}

function ExportMenu({
  onExport,
  className = "",
}: {
  onExport: (f: "png" | "jpeg" | "pdf") => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useDismissOnOutside(open, () => setOpen(false), rootRef);
  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1 rounded-md border border-white/55 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
      >
        تنزيل ▾
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-[200] mt-1 min-w-[7.5rem] rounded-lg border border-[#d4c4a8] bg-white py-1 text-[#1a365d] shadow-xl"
        >
          {(["png", "jpeg", "pdf"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className="block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]"
              onClick={() => {
                onExport(f);
                setOpen(false);
              }}
            >
              {f === "png" ? "PNG" : f === "jpeg" ? "JPG" : "PDF"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BranchSwitch({
  value,
  onChange,
  showPhotos,
  onShowPhotos,
}: {
  value: BranchKey;
  onChange: (b: BranchKey) => void;
  showPhotos: boolean;
  onShowPhotos: (v: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useDismissOnOutside(open, () => setOpen(false), rootRef);
  const labels: Record<BranchKey, string> = {
    all: "كل الشجرة",
    محمد: "فرع محمد",
    علي: "فرع علي",
    خليفة: "فرع خليفة",
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 rounded-md border border-white/50 bg-transparent px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 md:text-sm"
      >
        <TreeSwitchIcon />
        تبديل الشجرة
        <span className="text-white/60">▾</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-[200] mt-1 min-w-[11rem] rounded-lg border border-[#d4c4a8] bg-white py-1 text-[#1a365d] shadow-xl"
        >
          {(["all", "محمد", "علي", "خليفة"] as const).map((b) => (
            <button
              key={b}
              type="button"
              className={`block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec] ${value === b ? "bg-[#f8f4ec] font-semibold" : ""}`}
              onClick={() => {
                onChange(b);
                setOpen(false);
              }}
            >
              {labels[b]}
            </button>
          ))}
          <label className="flex cursor-pointer items-center gap-2 border-t px-3 py-2 text-xs text-gray-600">
            <input
              type="checkbox"
              checked={showPhotos}
              onChange={(e) => onShowPhotos(e.target.checked)}
              className="accent-[#c9a227]"
            />
            صور الذكور
          </label>
        </div>
      )}
    </div>
  );
}

function OutlineBtn({
  label,
  onClick,
  pdfBadge,
}: {
  label: string;
  onClick: () => void;
  pdfBadge?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-md border border-white/55 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 md:text-sm"
    >
      {pdfBadge && (
        <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-red-500 text-[8px] font-bold text-white">
          P
        </span>
      )}
      {label}
    </button>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3-3" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="opacity-90">
      <path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4zm0 2c-3.3 0-6 1.3-6 3v1h12v-1c0-1.7-2.7-3-6-3z" />
    </svg>
  );
}

function TreeSwitchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="6" cy="6" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="12" cy="18" r="2" />
      <path d="M8 6h8M7 8l4 8M17 8l-4 8" />
    </svg>
  );
}