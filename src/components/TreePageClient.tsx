"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import * as htmlToImage from "html-to-image";
import { jsPDF } from "jspdf";
import FamilyTree, { type FamilyTreeHandle } from "@/components/FamilyTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import TreeSidePanels from "@/components/TreeSidePanels";
import DesertBackdrop from "@/components/DesertBackdrop";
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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#f4efe6]" dir="rtl">
      <header className="z-30 shrink-0 bg-[#152a47] text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2.5 md:px-5">
          <form className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-auto" onSubmit={(e) => e.preventDefault()}>
            <span className="shrink-0 text-lg md:text-xl" aria-hidden>
              🌳
            </span>
            <h1 className="shrink-0 text-sm font-bold md:text-lg">{siteTitle}</h1>
            <input
              type="search"
              placeholder="ابحث عن اسم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="mx-auto w-full max-w-md flex-1 rounded-full border-0 bg-white/12 px-4 py-2 text-sm text-white placeholder:text-white/60 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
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
            <label className="hidden items-center gap-1 text-xs sm:flex">
              <input type="checkbox" className="accent-amber-400" checked={showPhotos} onChange={(e) => setShowPhotos(e.target.checked)} />
              صور الذكور
            </label>
            <a href="/admin/login" className="rounded-lg border border-white/25 px-3 py-1.5 text-sm hover:bg-white/10">
              تسجيل الدخول
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 md:px-5">
          <TreeBtn label="ملء الشاشة" onClick={toggleFullscreen} small />
          <TreeBtn label="تكبير" onClick={() => treeRef.current?.zoomIn()} small />
          <TreeBtn label="تصغير" onClick={() => treeRef.current?.zoomOut()} small />
          <TreeBtn label="ملاءمة الشاشة" onClick={() => treeRef.current?.fitView()} small />
          <span className="mr-auto hidden text-xs text-white/50 md:inline">|</span>
          {(["all", "محمد", "علي", "خليفة"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => applyBranchView(b)}
              className={`rounded-full px-2 py-0.5 text-xs transition ${
                branchView === b ? "bg-amber-500 text-white" : "text-white/80 hover:bg-white/10"
              }`}
            >
              {b === "all" ? "كل الشجرة" : `فرع ${b}`}
            </button>
          ))}
        </div>
      </header>

      <div
        className="relative min-h-0 flex-1 bg-gradient-to-b from-[#f7f2ea] to-[#ebe4d8]"
        ref={viewportRef}
      >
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
      className={`rounded-md bg-white/10 font-medium text-white transition hover:bg-white/20 ${
        small ? "px-2 py-0.5 text-xs" : "px-2.5 py-1.5 text-sm"
      }`}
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