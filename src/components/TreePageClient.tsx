"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as htmlToImage from "html-to-image";
import { jsPDF } from "jspdf";
import FamilyTree, { type FamilyTreeHandle } from "@/components/FamilyTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import TreeSidePanels from "@/components/TreeSidePanels";
import HeritageBackdrop from "@/components/HeritageBackdrop";
import GoldRibbons from "@/components/GoldRibbons";
import ParchmentBackground from "@/components/ParchmentBackground";
import TreeTopBar from "@/components/TreeTopBar";
import TreeToolbar from "@/components/TreeToolbar";
import { THEME } from "@/lib/branch-colors";
import {
  parseTreeLayoutStyle,
  type TreeLayoutStyle,
} from "@/lib/tree-layout-styles";
import { TREE_LAYOUT_STORAGE_KEY } from "@/lib/user-tree-layout";
import type { D3TreeNode } from "@/lib/tree";
import {
  ancestorIdsToReveal,
  collapseOtherMainBranches,
  defaultExplorationCollapsed,
  sliceForExport,
} from "@/lib/tree-ui";
import { findFirstNodeByQuery } from "@/lib/tree-search";
import BranchAddWizard from "@/components/BranchAddWizard";
import { mergeChildrenIntoTree, findNodeInTree } from "@/lib/tree-lazy";
import { applyTreePatch, type TreePatchCreateChild } from "@/lib/tree-patch";
import { computeTreeStats } from "@/lib/tree-stats";
import { useIsMobile } from "@/hooks/use-is-mobile";

type Props = {
  treeRoot: D3TreeNode;
  showMalePhotosDefault: boolean;
  siteTitle: string;
  canEdit: boolean;
  /** داخل لوحة التحكم — بدون الخروج للصفحة الرئيسية */
  embedded?: boolean;
  /** إظهار رابط لوحة التحكم بدل تسجيل الدخول */
  showAdminLink?: boolean;
  /** لوحات إحصائيات / فروع / دليل الرموز (افتراضي: ظاهرة للجميع) */
  showSidePanels?: boolean;
  treeLayoutStyle?: string | null;
  /** حفظ التفضيل في حساب المستخدم (لوحة الإدارة) */
  persistLayoutPreference?: boolean;
  showGedcomExport?: boolean;
  gedcomPublicExport?: boolean;
};

export default function TreePageClient({
  treeRoot,
  showMalePhotosDefault,
  siteTitle,
  canEdit,
  embedded = false,
  showAdminLink = false,
  showSidePanels = false,
  treeLayoutStyle,
  persistLayoutPreference = false,
  showGedcomExport = false,
  gedcomPublicExport = false,
}: Props) {
  const serverDefault = parseTreeLayoutStyle(treeLayoutStyle);
  const [layoutStyle, setLayoutStyle] = useState<TreeLayoutStyle>(serverDefault);
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showPhotos, setShowPhotos] = useState(showMalePhotosDefault);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<PersonDetailView | null>(null);
  const [personLoading, setPersonLoading] = useState(false);
  const [liveRoot, setLiveRoot] = useState(treeRoot);
  const [autoFitOnLayout, setAutoFitOnLayout] = useState(true);
  const [collapsed, setCollapsed] = useState(() => defaultExplorationCollapsed(treeRoot));
  const [branchView, setBranchView] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [exportScope, setExportScope] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [wizardOpen, setWizardOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<FamilyTreeHandle>(null);
  const isMobile = useIsMobile();
  useEffect(() => {
    setLiveRoot(treeRoot);
  }, [treeRoot]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TREE_LAYOUT_STORAGE_KEY);
      if (raw === "cartesian" || raw === "classic" || raw === "radial") {
        setLayoutStyle(raw);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const onLayoutStyleChange = useCallback(
    (next: TreeLayoutStyle) => {
      setLayoutStyle(next);
      try {
        window.localStorage.setItem(TREE_LAYOUT_STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
      if (persistLayoutPreference) {
        void fetch("/api/users/me/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredTreeLayout: next }),
        });
      }
      setAutoFitOnLayout(true);
    },
    [persistLayoutPreference],
  );

  const onTreeViewReady = useCallback(() => {
    setAutoFitOnLayout(false);
  }, []);

  const stats = useMemo(() => computeTreeStats(liveRoot), [liveRoot]);

  const viewRoot = useMemo(() => {
    if (branchView === "all") return liveRoot;
    return sliceForExport(liveRoot, branchView);
  }, [branchView, liveRoot]);

  const mergedCollapsed = useMemo(() => {
    const b = collapseOtherMainBranches(liveRoot, branchView);
    return new Set([...collapsed, ...b]);
  }, [branchView, collapsed, liveRoot]);

  const applyBranchView = (name: "all" | "محمد" | "علي" | "خليفة") => {
    setBranchView(name);
    setExportScope(name);
    window.setTimeout(() => treeRef.current?.fitView(), 200);
  };

  const handleExport = (format: "png" | "jpeg" | "pdf") => {
    void download(format);
  };

  const loadPerson = useCallback(async (id: string) => {
    setSelectedId(id);
    setPersonLoading(true);
    try {
      const res = await fetch(`/api/persons/${id}`);
      if (res.ok) setPerson(await res.json());
      else setPerson(null);
    } finally {
      setPersonLoading(false);
    }
  }, []);

  const closePerson = useCallback(() => {
    setPerson(null);
    setSelectedId(null);
    setPersonLoading(false);
  }, []);

  const refreshTree = useCallback(
    async (patch?: TreePatchCreateChild) => {
      if (patch) {
        setLiveRoot((prev) => applyTreePatch(prev, patch));
      }
      if (selectedId) await loadPerson(selectedId);
    },
    [selectedId, loadPerson],
  );

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    const t = window.setTimeout(() => {
      const hit = findFirstNodeByQuery(liveRoot, q);
      if (!hit) return;
      const ancestors = ancestorIdsToReveal(liveRoot, hit.id);
      if (ancestors?.length) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          for (const id of ancestors) next.delete(id);
          return next;
        });
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [search, liveRoot]);

  const toggleCollapse = useCallback(
    (id: string) => {
      const node = findNodeInTree(liveRoot, id);
      const expanding = collapsed.has(id);
      if (expanding && node?.data.lazyUnloaded) {
        void fetch(`/api/tree/children/${id}`)
          .then((r) => r.json())
          .then((data: { children?: D3TreeNode[] }) => {
            if (data.children?.length) {
              setLiveRoot((prev) => mergeChildrenIntoTree(prev, id, data.children!));
            }
          });
      }
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [collapsed, liveRoot],
  );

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
    <div
      className={`flex flex-col overflow-hidden ${embedded ? "h-full min-h-0" : "h-[100dvh]"}`}
      style={{ background: THEME.parchment }}
      dir="rtl"
    >
      <TreeTopBar
        siteTitle={siteTitle}
        search={search}
        onSearch={setSearch}
        branchView={branchView}
        onBranchView={applyBranchView}
        showPhotos={showPhotos}
        onShowPhotos={setShowPhotos}
        onExport={handleExport}
        showAdminLink={showAdminLink}
        backToAdmin={embedded}
      />
      <TreeToolbar
        treeRef={treeRef}
        onFullscreen={toggleFullscreen}
        layoutStyle={layoutStyle}
        onLayoutStyleChange={onLayoutStyleChange}
        showAddWizard={canEdit}
        onOpenWizard={() => setWizardOpen(true)}
        showGedcomExport={showGedcomExport}
        gedcomPublicExport={gedcomPublicExport}
      />
      <BranchAddWizard
        treeRoot={liveRoot}
        open={wizardOpen && canEdit}
        onClose={() => setWizardOpen(false)}
        onSelectPerson={(id) => {
          setWizardOpen(false);
          void loadPerson(id);
        }}
      />

      <div className="relative min-h-0 flex-1" ref={viewportRef} data-testid="tree-viewport">
        <ParchmentBackground />
        <GoldRibbons />
        <HeritageBackdrop />
        {showSidePanels && (
          <TreeSidePanels stats={stats} onBranchClick={applyBranchView} activeBranch={branchView} />
        )}
        <FamilyTree
          ref={treeRef}
          root={viewRoot}
          showMalePhotos={showPhotos}
          onSelect={loadPerson}
          highlightId={selectedId}
          searchQuery={search}
          collapsed={mergedCollapsed}
          onToggleCollapse={toggleCollapse}
          layoutStyle={layoutStyle}
          autoFitOnLayout={autoFitOnLayout}
          onViewReady={onTreeViewReady}
          fitViewportInset={
            showSidePanels ? { horizontal: isMobile ? 20 : 200, vertical: 72 } : undefined
          }
        />
        <button
          type="button"
          onClick={shareWhatsApp}
          className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-10 rounded-full bg-emerald-600 px-3 py-2.5 text-xs text-white shadow-lg hover:bg-emerald-500 md:bottom-4 md:left-4 md:text-sm"
        >
          واتساب
        </button>
      </div>

      <p className="shrink-0 bg-[#f4efe6] px-2 py-1.5 text-center text-[10px] leading-snug text-[#6b5c4a] md:text-xs">
        اضغط على الاسم للتفاصيل — زر + / − لفتح الفروع — اسحب للتنقل أو قرّب بإصبعين
      </p>

      <PersonModal
        person={person}
        open={selectedId !== null}
        loading={personLoading}
        onClose={closePerson}
        onNavigate={loadPerson}
        canEdit={canEdit}
        onRefresh={canEdit ? refreshTree : undefined}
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