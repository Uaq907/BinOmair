"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import * as htmlToImage from "html-to-image";
import { jsPDF } from "jspdf";
import FamilyTree, { type FamilyTreeHandle } from "@/components/FamilyTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import TreeSidePanels from "@/components/TreeSidePanels";
import DesertBackdrop from "@/components/DesertBackdrop";
import ParchmentBackground from "@/components/ParchmentBackground";
import TreeLogo from "@/components/TreeLogo";
import { BRANCH_STYLES, THEME } from "@/lib/branch-colors";
import type { D3TreeNode } from "@/lib/tree";
import { collapseOtherMainBranches, sliceForExport } from "@/lib/tree-ui";
import { computeTreeStats } from "@/lib/tree-stats";

type Props = {
  treeRoot: D3TreeNode;
  showMalePhotosDefault: boolean;
  siteTitle: string;
  canEdit: boolean;
};

export default function TreePageClient({
  treeRoot,
  showMalePhotosDefault,
  siteTitle,
  canEdit,
}: Props) {
  const [search, setSearch] = useState("");
  const [showPhotos, setShowPhotos] = useState(showMalePhotosDefault);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<PersonDetailView | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [branchView, setBranchView] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [exportScope, setExportScope] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<FamilyTreeHandle>(null);

  const stats = useMemo(() => computeTreeStats(treeRoot), [treeRoot]);

  const viewRoot = useMemo(() => {
    if (branchView === "all") return treeRoot;
    return sliceForExport(treeRoot, branchView);
  }, [branchView, treeRoot]);

  const mergedCollapsed = useMemo(() => {
    const b = collapseOtherMainBranches(treeRoot, branchView);
    return new Set([...collapsed, ...b]);
  }, [branchView, collapsed, treeRoot]);

  const applyBranchView = (name: "all" | "محمد" | "علي" | "خليفة") => {
    setBranchView(name);
    setExportScope(name);
    window.setTimeout(() => treeRef.current?.fitView(), 200);
  };

  const loadPerson = useCallback(async (id: string) => {
    setSelectedId(id);
    const res = await fetch(`/api/persons/${id}`);
    if (res.ok) setPerson(await res.json());
  }, []);

  const toggleCollapse = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const shareWhatsApp = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = encodeURIComponent(`${siteTitle}\n${url}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const toggleFullscreen = async () => {
    const el = viewportRef.current;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await el.requestFullscreen();
  };

  const download = async (format: "png" | "jpeg" | "pdf") => {
    const el = viewportRef.current;
    if (!el) return;
    setDownloadOpen(false);
    const prevView = branchView;
    if (exportScope !== branchView) {
      setBranchView(exportScope);
      await new Promise((r) => setTimeout(r, 550));
    }
    treeRef.current?.fitView();
    await new Promise((r) => setTimeout(r, 650));

    const dataUrl = await htmlToImage.toPng(el, {
      cacheBust: true,
      pixelRatio: 4,
      backgroundColor: "#ebe4d8",
    });

    if (format === "pdf") {
      const img = new Image();
      img.src = dataUrl;
      await new Promise((r) => {
        img.onload = r;
      });
      const pdf = new jsPDF({
        orientation: img.width > img.height ? "landscape" : "portrait",
        unit: "px",
        format: [img.width, img.height],
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, img.width, img.height);
      const suffix = exportScope === "all" ? "full" : exportScope;
      pdf.save(`binomair-tree-${suffix}.pdf`);
      if (exportScope !== prevView) setBranchView(prevView);
      return;
    }

    const blob = await (await fetch(dataUrl)).blob();
    const suffix = exportScope === "all" ? "full" : exportScope;
    triggerDownload(blob, `binomair-tree-${suffix}.${format === "jpeg" ? "jpg" : "png"}`);
    if (exportScope !== prevView) setBranchView(prevView);
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden" style={{ background: THEME.parchment }} dir="rtl">
      <header className="z-30 shrink-0 text-white shadow-lg" style={{ background: THEME.navy }}>
        <div className="flex flex-wrap items-center gap-2 border-b border-[#d4af37]/25 px-3 py-2.5 md:px-5">
          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            <TreeLogo className="h-9 w-9 md:h-10 md:w-10" />
            <h1 className="max-w-[10rem] text-sm font-bold leading-tight text-[#f5e9c8] md:max-w-none md:text-lg">
              {siteTitle}
            </h1>
          </div>
          <form
            className="flex min-w-0 flex-1 basis-full items-center justify-center sm:basis-auto"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="relative w-full max-w-md">
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/50" aria-hidden>
                🔍
              </span>
              <input
                type="search"
                placeholder="ابحث عن اسم..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-full border border-white/15 bg-[#0f1f35] py-2 pl-4 pr-9 text-sm text-white placeholder:text-white/55 focus:border-[#d4af37]/50 focus:outline-none focus:ring-2 focus:ring-[#d4af37]/35"
              />
            </div>
          </form>
          <div className="mr-auto flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setDownloadOpen((o) => !o)}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium hover:bg-amber-500"
              >
                تنزيل الشجرة ▾
              </button>
              {downloadOpen && (
                <div className="absolute left-0 top-full z-40 mt-1 min-w-[200px] rounded-lg border border-[#d4c4a8] bg-white py-1 text-[#1a365d] shadow-xl">
                  <label className="block border-b px-3 py-2 text-xs text-gray-500">
                    النطاق
                    <select
                      value={exportScope}
                      onChange={(e) =>
                        setExportScope(e.target.value as "all" | "محمد" | "علي" | "خليفة")
                      }
                      className="mt-1 w-full rounded border px-2 py-1 text-sm"
                    >
                      <option value="all">الشجرة كاملة</option>
                      <option value="محمد">فرع محمد</option>
                      <option value="علي">فرع علي</option>
                      <option value="خليفة">فرع خليفة</option>
                    </select>
                  </label>
                  <button type="button" className="block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]" onClick={() => download("pdf")}>
                    PDF
                  </button>
                  <button type="button" className="block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]" onClick={() => download("png")}>
                    PNG
                  </button>
                  <button type="button" className="block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]" onClick={() => download("jpeg")}>
                    JPG
                  </button>
                </div>
              )}
            </div>
            <label className="hidden items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-2 py-1 text-xs sm:flex">
              <input
                type="checkbox"
                className="accent-[#d4af37]"
                checked={showPhotos}
                onChange={(e) => setShowPhotos(e.target.checked)}
              />
              صور الذكور
            </label>
            <a href="/admin/login" className="rounded-lg border border-white/25 px-3 py-1.5 text-sm hover:bg-white/10">
              تسجيل الدخول
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0f1f35]/55 px-3 py-1.5 md:px-5">
          <TreeBtn label="ملء الشاشة" onClick={toggleFullscreen} small />
          <TreeBtn label="تكبير" onClick={() => treeRef.current?.zoomIn()} small />
          <TreeBtn label="تصغير" onClick={() => treeRef.current?.zoomOut()} small />
          <TreeBtn label="ملاءمة الشاشة" onClick={() => treeRef.current?.fitView()} small />
          <span className="mr-auto hidden text-xs text-[#d4af37]/40 md:inline">◆</span>
          <BranchChip
            label="كل الشجرة"
            active={branchView === "all"}
            color="#e8952e"
            onClick={() => applyBranchView("all")}
          />
          <BranchChip
            label="فرع محمد"
            active={branchView === "محمد"}
            color={BRANCH_STYLES.mohammed.stroke}
            onClick={() => applyBranchView("محمد")}
          />
          <BranchChip
            label="فرع علي"
            active={branchView === "علي"}
            color={BRANCH_STYLES.ali.stroke}
            onClick={() => applyBranchView("علي")}
          />
          <BranchChip
            label="فرع خليفة"
            active={branchView === "خليفة"}
            color={BRANCH_STYLES.khalifa.stroke}
            onClick={() => applyBranchView("خليفة")}
          />
        </div>
      </header>

      <div className="relative min-h-0 flex-1" ref={viewportRef}>
        <ParchmentBackground />
        <DesertBackdrop />
        <TreeSidePanels stats={stats} onBranchClick={applyBranchView} activeBranch={branchView} />
        <FamilyTree
          ref={treeRef}
          root={viewRoot}
          showMalePhotos={showPhotos}
          onSelect={loadPerson}
          highlightId={selectedId}
          searchQuery={search}
          collapsed={mergedCollapsed}
          onToggleCollapse={toggleCollapse}
        />
        <button
          type="button"
          onClick={shareWhatsApp}
          className="absolute bottom-4 left-4 z-10 rounded-full bg-emerald-600 px-3 py-2 text-xs text-white shadow-lg hover:bg-emerald-500 md:text-sm"
        >
          واتساب
        </button>
      </div>

      <p className="shrink-0 bg-[#f4efe6] px-3 py-1 text-center text-[10px] text-[#6b5c4a] md:text-xs">
        اضغط على الاسم للتفاصيل — زر + / − لفتح وإغلاق الفروع
      </p>

      <PersonModal
        person={person}
        onClose={() => {
          setPerson(null);
          setSelectedId(null);
        }}
        onNavigate={loadPerson}
        canEdit={canEdit}
      />
    </div>
  );
}

function TreeBtn({
  label,
  onClick,
  small,
}: {
  label: string;
  onClick: () => void;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border border-white/10 bg-white/10 font-medium text-white transition hover:bg-white/20 ${
        small ? "px-2 py-0.5 text-xs" : "px-2.5 py-1.5 text-sm"
      }`}
    >
      {label}
    </button>
  );
}

function BranchChip({
  label,
  color,
  active,
  onClick,
}: {
  label: string;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm transition md:text-xs"
      style={
        active
          ? { background: color, color: "#fff", boxShadow: `0 0 0 2px ${color}55` }
          : { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.9)", border: `1px solid ${color}66` }
      }
    >
      {label}
    </button>
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}