"use client";

import { useCallback, useRef, useState } from "react";
import * as htmlToImage from "html-to-image";
import { jsPDF } from "jspdf";
import FamilyTree, { type FamilyTreeHandle } from "@/components/FamilyTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import type { D3TreeNode } from "@/lib/tree";
import { BRANCH_STYLES } from "@/lib/branch-colors";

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
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<FamilyTreeHandle>(null);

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
    treeRef.current?.fitView();
    await new Promise((r) => setTimeout(r, 500));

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
      pdf.save("binomair-tree.pdf");
      return;
    }

    const blob = await (await fetch(dataUrl)).blob();
    triggerDownload(blob, `binomair-tree.${format === "jpeg" ? "jpg" : "png"}`);
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#f4efe6]" dir="rtl">
      <header className="z-20 shrink-0 border-b border-[#d4c4a8]/60 bg-gradient-to-l from-[#1a365d] to-[#234876] px-3 py-2.5 text-white shadow-md md:px-5">
        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          <h1 className="text-base font-bold tracking-wide md:text-lg">{siteTitle}</h1>
          <input
            type="search"
            placeholder="بحث عن اسم..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-[140px] flex-1 rounded-lg border-0 bg-white/15 px-3 py-1.5 text-sm text-white placeholder:text-white/70 backdrop-blur-sm focus:bg-white/25 focus:outline-none md:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-1.5 text-xs md:text-sm">
            <label className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1">
              <input
                type="checkbox"
                className="accent-amber-400"
                checked={showPhotos}
                onChange={(e) => setShowPhotos(e.target.checked)}
              />
              صور الذكور
            </label>
            <a href="/admin/login" className="rounded-lg bg-amber-600/90 px-2.5 py-1 font-medium hover:bg-amber-500">
              الدخول
            </a>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] md:text-xs">
          {(Object.keys(BRANCH_STYLES) as Array<keyof typeof BRANCH_STYLES>)
            .filter((k) => k !== "center")
            .map((key) => (
              <span
                key={key}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                style={{
                  background: BRANCH_STYLES[key].fill,
                  color: BRANCH_STYLES[key].text,
                  border: `1px solid ${BRANCH_STYLES[key].stroke}`,
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: BRANCH_STYLES[key].stroke }}
                />
                فرع {BRANCH_STYLES[key].label}
              </span>
            ))}
          <span className="text-white/70">† متوفى</span>
        </div>
      </header>

      <div className="relative min-h-0 flex-1" ref={viewportRef}>
        <FamilyTree
          ref={treeRef}
          root={treeRoot}
          showMalePhotos={showPhotos}
          onSelect={loadPerson}
          highlightId={selectedId}
          searchQuery={search}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />

        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap justify-between gap-2 md:left-auto md:right-4 md:w-auto">
          <div className="pointer-events-auto flex flex-wrap gap-1 rounded-xl border border-[#d4c4a8] bg-white/95 p-1.5 shadow-lg backdrop-blur">
            <TreeBtn label="تكبير" onClick={() => treeRef.current?.zoomIn()} />
            <TreeBtn label="تصغير" onClick={() => treeRef.current?.zoomOut()} />
            <TreeBtn label="ملاءمة" onClick={() => treeRef.current?.fitView()} />
            <TreeBtn label="ملء الشاشة" onClick={toggleFullscreen} />
          </div>
          <div className="pointer-events-auto flex flex-wrap gap-1 rounded-xl border border-[#d4c4a8] bg-white/95 p-1.5 shadow-lg backdrop-blur">
            <TreeBtn label="PNG" onClick={() => download("png")} />
            <TreeBtn label="PDF" onClick={() => download("pdf")} />
            <TreeBtn label="واتساب" onClick={shareWhatsApp} accent />
          </div>
        </div>
      </div>

      <p className="shrink-0 bg-[#f4efe6] px-3 py-1 text-center text-[10px] text-[#6b5c4a] md:text-xs">
        اضغط على الاسم لعرض البيانات — استخدم + / − لفتح وإغلاق الفرع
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
  accent,
}: {
  label: string;
  onClick: () => void;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition md:text-sm ${
        accent
          ? "bg-emerald-600 text-white hover:bg-emerald-500"
          : "bg-[#f8f4ec] text-[#1a365d] hover:bg-[#ebe4d8]"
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