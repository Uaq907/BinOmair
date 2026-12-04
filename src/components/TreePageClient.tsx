"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import type { TreeViewHandle } from "@/lib/tree-view-handle";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import TreeSidePanels from "@/components/TreeSidePanels";
import ParchmentBackground from "@/components/ParchmentBackground";

const DesignLabTree = dynamic(() => import("@/components/DesignLabTree"), { ssr: false });
const FamilyTree = dynamic(() => import("@/components/FamilyTree"), { ssr: false });
const HeritageBackdrop = dynamic(() => import("@/components/HeritageBackdrop"), { ssr: false });
const GoldRibbons = dynamic(() => import("@/components/GoldRibbons"), { ssr: false });
const PosterGoldFrame = dynamic(() => import("@/components/PosterGoldFrame"), { ssr: false });
import TreeTopBar from "@/components/TreeTopBar";
import TreeToolbar from "@/components/TreeToolbar";
import { THEME } from "@/lib/branch-colors";
import type { D3TreeNode } from "@/lib/tree";
import {
  ancestorIdsToReveal,
  collapseOtherMainBranches,
  sliceForExport,
} from "@/lib/tree-ui";
import { findFirstNodeByQuery } from "@/lib/tree-search";
import BranchAddWizard from "@/components/BranchAddWizard";
import { mergeChildrenIntoTree, findNodeInTree } from "@/lib/tree-lazy";
import { applyTreePatch, patchPersonInTree, type TreePatchCreateChild } from "@/lib/tree-patch";
import { computeTreeStats } from "@/lib/tree-stats";
import {
  invalidateClientTreeCache,
  readCachedTreeRoot,
  writeCachedTreeRoot,
} from "@/lib/client-tree-cache";
import {
  DEFAULT_PUBLIC_TREE_LAYOUT,
  isFamilyTreeLayout,
  type PublicTreeLayout,
} from "@/lib/tree-layout-styles";
import {
  readStoredPublicTreeLayout,
  writeStoredPublicTreeLayout,
} from "@/lib/user-tree-layout";

type Props = {
  treeRoot?: D3TreeNode | null;
  /** جلب الشجرة من /api/tree بعد عرض الواجهة — يخفّض حجم HTML ويسرّع أول رسم */
  loadTreeOnClient?: boolean;
  showMalePhotosDefault: boolean;
  siteTitle: string;
  canEdit: boolean;
  /** داخل لوحة التحكم — بدون الخروج للصفحة الرئيسية */
  embedded?: boolean;
  /** إظهار رابط لوحة التحكم بدل تسجيل الدخول */
  showAdminLink?: boolean;
  /** لوحات إحصائيات / فروع / دليل الرموز (افتراضي: ظاهرة للجميع) */
  showSidePanels?: boolean;
};

export default function TreePageClient({
  treeRoot = null,
  loadTreeOnClient = false,
  showMalePhotosDefault,
  siteTitle,
  canEdit,
  embedded = false,
  showAdminLink = false,
  showSidePanels = false,
}: Props) {
  const [search, setSearch] = useState("");
  const [showPhotos, setShowPhotos] = useState(showMalePhotosDefault);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<PersonDetailView | null>(null);
  const [personLoading, setPersonLoading] = useState(false);
  const [liveRoot, setLiveRoot] = useState<D3TreeNode | null>(treeRoot ?? null);
  const [treeFetchPending, setTreeFetchPending] = useState(
    loadTreeOnClient && !treeRoot,
  );
  const [treeFetchError, setTreeFetchError] = useState(false);
  const [autoFitOnLayout, setAutoFitOnLayout] = useState(true);
  const collapsedInitRef = useRef(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [treeLayout, setTreeLayout] = useState<PublicTreeLayout>(DEFAULT_PUBLIC_TREE_LAYOUT);
  const [branchView, setBranchView] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [exportScope, setExportScope] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [exportPhase, setExportPhase] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [treePainted, setTreePainted] = useState(false);
  const [treeLoadTimedOut, setTreeLoadTimedOut] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<TreeViewHandle>(null);
  useEffect(() => {
    setTreeLayout(readStoredPublicTreeLayout());
  }, []);

  useEffect(() => {
    if (!loadTreeOnClient) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.href = "/api/tree";
    link.as = "fetch";
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, [loadTreeOnClient]);

  useEffect(() => {
    if (treeRoot) {
      setLiveRoot(treeRoot);
      writeCachedTreeRoot(treeRoot);
      setTreeFetchPending(false);
      setTreeFetchError(false);
    }
  }, [treeRoot]);

  useEffect(() => {
    if (!loadTreeOnClient) return;
    const cached = readCachedTreeRoot();
    if (cached) {
      setLiveRoot(cached);
      setTreeFetchPending(false);
    }
    let cancelled = false;
    if (!cached) {
      setTreeFetchPending(true);
      setTreeFetchError(false);
    }
    void (async () => {
      try {
        const res = await fetch("/api/tree", { credentials: "same-origin" });
        if (!res.ok) throw new Error("tree_fetch_failed");
        const data = (await res.json()) as { root: D3TreeNode | null };
        if (!cancelled && data.root) {
          setLiveRoot(data.root);
          writeCachedTreeRoot(data.root);
        }
      } catch {
        if (!cancelled && !cached) setTreeFetchError(true);
      } finally {
        if (!cancelled) setTreeFetchPending(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadTreeOnClient, treeRoot]);

  useEffect(() => {
    if (!liveRoot) return;
    collapsedInitRef.current = false;
  }, [liveRoot?.id]);

  useEffect(() => {
    if (!liveRoot || collapsedInitRef.current) return;
    collapsedInitRef.current = true;
    setCollapsed(new Set());
    setAutoFitOnLayout(true);
  }, [liveRoot]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    onFs();
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const onTreeViewReady = useCallback(() => {
    setAutoFitOnLayout(false);
    setTreePainted(true);
    setTreeLoadTimedOut(false);
  }, []);

  useEffect(() => {
    setTreePainted(false);
    setTreeLoadTimedOut(false);
    const t = window.setTimeout(() => setTreeLoadTimedOut(true), 45_000);
    return () => window.clearTimeout(t);
  }, [liveRoot?.id, branchView, treeLayout]);

  const applyTreeLayout = useCallback((layout: PublicTreeLayout) => {
    writeStoredPublicTreeLayout(layout);
    setTreeLayout(layout);
    setTreePainted(false);
    setAutoFitOnLayout(true);
    window.setTimeout(() => treeRef.current?.fitView(), 280);
  }, []);

  const stats = useMemo(() => (liveRoot ? computeTreeStats(liveRoot) : null), [liveRoot]);

  const viewRoot = useMemo(() => {
    if (!liveRoot) return null;
    if (branchView === "all") return liveRoot;
    return sliceForExport(liveRoot, branchView);
  }, [branchView, liveRoot]);

  const mergedCollapsed = useMemo(() => {
    if (exportPhase || !liveRoot) return new Set<string>();
    const b = collapseOtherMainBranches(liveRoot, branchView);
    return new Set([...collapsed, ...b]);
  }, [branchView, collapsed, exportPhase, liveRoot]);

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

  const refetchTreeFromApi = useCallback(async () => {
    try {
      const res = await fetch("/api/tree", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = (await res.json()) as { root: D3TreeNode | null };
      if (data.root) {
        setLiveRoot(data.root);
        writeCachedTreeRoot(data.root);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const refreshTree = useCallback(
    async (
      patch?: TreePatchCreateChild,
      personPatch?: { id: string; firstName?: string; isDeceased?: boolean },
    ) => {
      if (patch) {
        invalidateClientTreeCache();
        setLiveRoot((prev) => (prev ? applyTreePatch(prev, patch) : prev));
        void refetchTreeFromApi();
      } else if (personPatch?.id) {
        setLiveRoot((prev) =>
          prev ? patchPersonInTree(prev, personPatch.id, personPatch) : prev,
        );
        void refetchTreeFromApi();
      } else if (canEdit) {
        invalidateClientTreeCache();
        await refetchTreeFromApi();
      }
      if (selectedId) await loadPerson(selectedId);
    },
    [canEdit, refetchTreeFromApi, selectedId, loadPerson],
  );

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    const t = window.setTimeout(() => {
      if (!liveRoot) return;
      const hit = findFirstNodeByQuery(liveRoot, q);
      if (!hit) return;
      const ancestors = ancestorIdsToReveal(liveRoot, hit.id);
      setCollapsed((prev) => {
        const next = new Set(prev);
        for (const id of ancestors ?? []) next.delete(id);
        if ((hit.children?.length ?? 0) > 0) next.delete(hit.id);
        return next;
      });
      window.setTimeout(() => treeRef.current?.fitView(), 300);
    }, 400);
    return () => window.clearTimeout(t);
  }, [search, liveRoot]);

  const toggleCollapse = useCallback(
    (id: string) => {
      if (!liveRoot) return;
      const node = findNodeInTree(liveRoot, id);
      const expanding = collapsed.has(id);
      if (expanding && node?.data.lazyUnloaded) {
        void fetch(`/api/tree/children/${id}`)
          .then((r) => r.json())
          .then((data: { children?: D3TreeNode[] }) => {
            if (data.children?.length) {
              setLiveRoot((prev) =>
                prev ? mergeChildrenIntoTree(prev, id, data.children!) : prev,
              );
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

  const toggleFullscreen = async () => {
    const el = viewportRef.current;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await el.requestFullscreen();
  };

  const download = async (format: "png" | "jpeg" | "pdf") => {
    const tree = treeRef.current;
    if (!tree) return;
    const prevView = branchView;
    const prevCollapsed = collapsed;
    const suffix = exportScope === "all" ? "full" : exportScope;
    try {
      if (exportScope !== branchView) {
        setBranchView(exportScope);
        await new Promise((r) => setTimeout(r, 500));
      }
      setCollapsed(new Set());
      setExportPhase(true);
      await waitForTreeExportReady();
      tree.fitView();
      await new Promise((r) => setTimeout(r, 450));
      await waitForTreeExportReady();
      const rasterMime = format === "jpeg" ? "image/jpeg" : "image/png";
      const pixelRatio = format === "pdf" ? 3 : 4;
      const { dataUrl, width, height } = await tree.exportTreeImage(rasterMime, pixelRatio);

      if (format === "pdf") {
        const pdf = new jsPDF({
          orientation: width > height ? "landscape" : "portrait",
          unit: "px",
          format: [width, height],
        });
        pdf.addImage(dataUrl, "PNG", 0, 0, width, height);
        pdf.save(`binomair-tree-${suffix}.pdf`);
        return;
      }

      const blob = await (await fetch(dataUrl)).blob();
      triggerDownload(blob, `binomair-tree-${suffix}.${format === "jpeg" ? "jpg" : "png"}`);
    } finally {
      setExportPhase(false);
      setCollapsed(prevCollapsed);
      if (exportScope !== prevView) setBranchView(prevView);
    }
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
        treeLayout={treeLayout}
        onTreeLayout={applyTreeLayout}
        showAdminLink={showAdminLink}
        backToAdmin={embedded}
      />
      <TreeToolbar
        treeRef={treeRef}
        isFullscreen={isFullscreen}
        onFullscreen={toggleFullscreen}
      />
      {liveRoot && (
        <BranchAddWizard
          treeRoot={liveRoot}
          open={wizardOpen && canEdit}
          onClose={() => setWizardOpen(false)}
          onSelectPerson={(id) => {
            setWizardOpen(false);
            void loadPerson(id);
          }}
        />
      )}

      <div className="relative min-h-0 flex-1" ref={viewportRef} data-testid="tree-viewport">
        <ParchmentBackground />
        <PosterGoldFrame />
        <GoldRibbons />
        <HeritageBackdrop />
        {showSidePanels && stats && (
          <TreeSidePanels stats={stats} onBranchClick={applyBranchView} activeBranch={branchView} />
        )}
        {viewRoot && treeLayout === "seats" && (
          <DesignLabTree
            key={`seats-${branchView}`}
            ref={treeRef}
            root={viewRoot}
            showMalePhotos={showPhotos}
            onSelect={loadPerson}
            highlightId={selectedId}
            searchQuery={search}
            collapsed={mergedCollapsed}
            onToggleCollapse={toggleCollapse}
            onViewReady={onTreeViewReady}
          />
        )}
        {viewRoot && isFamilyTreeLayout(treeLayout) && (
          <FamilyTree
            key={`${treeLayout}-${branchView}`}
            ref={treeRef}
            root={viewRoot}
            showMalePhotos={showPhotos}
            onSelect={loadPerson}
            highlightId={selectedId}
            searchQuery={search}
            collapsed={mergedCollapsed}
            onToggleCollapse={toggleCollapse}
            layoutStyle={treeLayout}
            autoFitOnLayout={autoFitOnLayout}
            onViewReady={onTreeViewReady}
          />
        )}
        {(!viewRoot || treeFetchPending || !treePainted) && (
          <div
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#f4efe6]/92 text-center"
            aria-live="polite"
          >
            <p className="text-sm font-semibold text-[#14243d]">
              {treeFetchPending ? "جاري جلب بيانات الشجرة…" : "جاري رسم الشجرة…"}
            </p>
            {treeFetchError && (
              <p className="pointer-events-auto text-xs text-red-800">
                تعذّر تحميل الشجرة.{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => window.location.reload()}
                >
                  إعادة المحاولة
                </button>
              </p>
            )}
            {treeLoadTimedOut && (
              <div className="pointer-events-auto flex flex-wrap justify-center gap-2 text-xs">
                <p className="w-full text-[#6b5c4a]">إن بقي الرق فارغاً، جرّب ملاءمة الشاشة أو تحديث الصفحة.</p>
                <button
                  type="button"
                  className="rounded-lg border border-[#c9a227] bg-white px-3 py-1.5 font-semibold text-[#1a2f4d]"
                  onClick={() => treeRef.current?.fitView()}
                >
                  ملاءمة
                </button>
                <button
                  type="button"
                  className="rounded-lg border px-3 py-1.5 text-[#1a2f4d]"
                  onClick={() => window.location.reload()}
                >
                  تحديث
                </button>
              </div>
            )}
          </div>
        )}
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

function waitForTreeExportReady(timeoutMs = 120_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => {
      const ready = document.querySelector('[data-tree-canvas][data-tree-ready="true"]');
      if (ready) resolve();
      else if (Date.now() - t0 > timeoutMs) reject(new Error("tree export timeout"));
      else requestAnimationFrame(tick);
    };
    tick();
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}