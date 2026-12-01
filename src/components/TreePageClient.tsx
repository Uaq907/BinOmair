"use client";

import { useCallback, useRef, useState } from "react";
import * as htmlToImage from "html-to-image";
import { jsPDF } from "jspdf";
import FamilyTree from "@/components/FamilyTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import type { D3TreeNode } from "@/lib/tree";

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
  const exportRef = useRef<HTMLDivElement>(null);

  const loadPerson = useCallback(async (id: string) => {
    setSelectedId(id);
    const res = await fetch(`/api/persons/${id}`);
    if (res.ok) setPerson(await res.json());
  }, []);

  const shareWhatsApp = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = encodeURIComponent(`${siteTitle}\n${url}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const download = async (format: "png" | "jpeg" | "svg" | "pdf") => {
    const el = exportRef.current?.querySelector("svg");
    if (!el) return;
    const wrapper = document.createElement("div");
    wrapper.appendChild(el.cloneNode(true));
    if (format === "svg") {
      const blob = new Blob([wrapper.innerHTML], { type: "image/svg+xml" });
      triggerDownload(blob, "family-tree.svg");
      return;
    }
    const dataUrl = await htmlToImage.toPng(exportRef.current!, { cacheBust: true, pixelRatio: 2 });
    if (format === "pdf") {
      const pdf = new jsPDF({ orientation: "landscape", unit: "px" });
      const img = new Image();
      img.src = dataUrl;
      await new Promise((r) => {
        img.onload = r;
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, img.width, img.height);
      pdf.save("family-tree.pdf");
      return;
    }
    const blob = await (await fetch(dataUrl)).blob();
    triggerDownload(blob, `family-tree.${format === "jpeg" ? "jpg" : "png"}`);
  };

  return (
    <div className="flex min-h-screen flex-col" dir="rtl">
      <header className="border-b bg-white px-4 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3">
          <h1 className="text-lg font-bold text-blue-900 md:text-xl">{siteTitle}</h1>
          <div className="mr-auto flex flex-wrap gap-2">
            <input
              type="search"
              placeholder="بحث عن اسم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" checked={showPhotos} onChange={(e) => setShowPhotos(e.target.checked)} />
              صور الذكور
            </label>
            <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => download("png")}>
              PNG
            </button>
            <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => download("jpeg")}>
              JPG
            </button>
            <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => download("pdf")}>
              PDF
            </button>
            <button type="button" className="rounded-lg bg-green-600 px-3 py-2 text-sm text-white" onClick={shareWhatsApp}>
              واتساب
            </button>
            <a href="/admin/login" className="rounded-lg bg-gray-800 px-3 py-2 text-sm text-white">
              الدخول
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4" ref={exportRef}>
        <FamilyTree
          root={treeRoot}
          showMalePhotos={showPhotos}
          onSelect={loadPerson}
          highlightId={selectedId}
          searchQuery={search}
        />
      </main>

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

function triggerDownload(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}