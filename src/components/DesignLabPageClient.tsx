"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import type { DesignLabTreeHandle } from "@/components/DesignLabTree";
import PersonModal, { type PersonDetailView } from "@/components/PersonModal";
import ParchmentBackground from "@/components/ParchmentBackground";
import TreeTopBar from "@/components/TreeTopBar";
import TreeToolbar from "@/components/TreeToolbar";
import { THEME } from "@/lib/branch-colors";
import type { D3TreeNode } from "@/lib/tree";
import { ancestorIdsToReveal, sliceForExport } from "@/lib/tree-ui";
import { findFirstNodeByQuery } from "@/lib/tree-search";
import { findNodeInTree, mergeChildrenIntoTree } from "@/lib/tree-lazy";
import { computeTreeStats } from "@/lib/tree-stats";
import { DESIGN_LAB_LAYOUT_VERSION } from "@/lib/design-lab/version";
import {
  readDesignLabTreeCache,
  writeDesignLabTreeCache,
} from "@/lib/design-lab-client-cache";

const DesignLabTree = dynamic(() => import("@/components/DesignLabTree"), { ssr: false });
const HeritageBackdrop = dynamic(() => import("@/components/HeritageBackdrop"), { ssr: false });
const GoldRibbons = dynamic(() => import("@/components/GoldRibbons"), { ssr: false });
const PosterGoldFrame = dynamic(() => import("@/components/PosterGoldFrame"), { ssr: false });

export default function DesignLabPageClient() {
  const siteTitle = "مختبر تصميم الشجرة — معاينة";
  const [search, setSearch] = useState("");
  const [showPhotos, setShowPhotos] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [person, setPerson] = useState<PersonDetailView | null>(null);
  const [personLoading, setPersonLoading] = useState(false);
  const [liveRoot, setLiveRoot] = useState<D3TreeNode | null>(null);
  const [treeFetchPending, setTreeFetchPending] = useState(true);
  const [treeFetchError, setTreeFetchError] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const collapsedInitRef = useRef(false);
  const [branchView, setBranchView] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [exportScope, setExportScope] = useState<"all" | "محمد" | "علي" | "خليفة">("all");
  const [exportPhase, setExportPhase] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [treePainted, setTreePainted] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<DesignLabTreeHandle>(null);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "preload";
    link.href = "/api/tree";
    link.as = "fetch";
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  useEffect(() => {
    const cached = readDesignLabTreeCache();
    if (cached) {
      setLiveRoot(cached);
      setTreeFetchPending(false);
    }
    let cancelled = false;
    void (async () => {
      if (!cached) setTreeFetchPending(true);
      try {
        const res = await fetch("/api/tree", { credentials: "same-origin" });
        if (!res.ok) throw new Error("tree_fetch_failed");
        const data = (await res.json()) as { root: D3TreeNode | null };
        if (!cancelled && data.root) {
          setLiveRoot(data.root);
          writeDesignLabTreeCache(data.root);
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
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    onFs();
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    if (!liveRoot) return;
    collapsedInitRef.current = false;
  }, [liveRoot?.id]);

  useEffect(() => {
    if (!liveRoot || collapsedInitRef.current) return;
    collapsedInitRef.current = true;
    setCollapsed(new Set());
  }, [liveRoot]);

  const stats = useMemo(() => (liveRoot ? computeTreeStats(liveRoot) : null), [liveRoot]);

  const viewRoot = useMemo(() => {
    if (!liveRoot) return null;
    if (branchView === "all") return liveRoot;
    return sliceForExport(liveRoot, branchView);
  }, [branchView, liveRoot]);

  const mergedCollapsed = useMemo(() => {
    if (exportPhase) return new Set<string>();
    return collapsed;
  }, [collapsed, exportPhase]);

  const applyBranchView = (name: "all" | "محمد" | "علي" | "خليفة") => {
    setBranchView(name);
    setExportScope(name);
    window.setTimeout(() => treeRef.current?.fitView(), 200);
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

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2 || !liveRoot) return;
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
      if (!liveRoot) return;
      const expanding = collapsed.has(id);
      const node = findNodeInTree(liveRoot, id);
      if (expanding && node?.data.lazyUnloaded) {
        void fetch(`/api/tree/children/${id}`)
          .then((r) => r.json())
          .then((data: { children?: D3TreeNode[] }) => {
            if (data.children?.length) {
              setLiveRoot((prev) => {
                if (!prev) return prev;
                const next = mergeChildrenIntoTree(prev, id, data.children!);
                writeDesignLabTreeCache(next);
                return next;
              });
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

  const handleExport = (format: "png" | "jpeg" | "pdf") => {
    void download(format);
  };

  const download = async (format: "png" | "jpeg" | "pdf") => {
    const tree = treeRef.current;
    if (!tree) return;
    const prevView = branchView;
    const prevCollapsed = collapsed;
    const suffix = exportScope === "all" ? "design-lab-full" : `design-lab-${exportScope}`;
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
      const { dataUrl, width, height } = await tree.exportTreeImage(rasterMime, 4);

      if (format === "pdf") {
        const pdf = new jsPDF({
          orientation: width > height ? "landscape" : "portrait",
          unit: "px",
          format: [width, height],
        });
        pdf.addImage(dataUrl, "PNG", 0, 0, width, height);
        pdf.save(`${suffix}.pdf`);
        return;
      }

      const blob = await (await fetch(dataUrl)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${suffix}.${format === "jpeg" ? "jpg" : "png"}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setExportPhase(false);
      setCollapsed(prevCollapsed);
      if (exportScope !== prevView) setBranchView(prevView);
    }
  };

  const onTreeViewReady = useCallback(() => {
    setTreePainted(true);
  }, []);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden" style={{ background: THEME.parchment }}>
      <div className="shrink-0 border-b border-amber-700/40 bg-amber-100/90 px-3 py-2 text-center text-xs font-semibold text-amber-950 md:text-sm">
        معاينة تجريبية — المحرك v{DESIGN_LAB_LAYOUT_VERSION} (مقاعد فرعية). الصفحة الرئيسية للإنتاج لم تُستبدل بعد.
      </div>
      <TreeTopBar
        siteTitle={siteTitle}
        search={search}
        onSearch={setSearch}
        branchView={branchView}
        onBranchView={applyBranchView}
        showPhotos={showPhotos}
        onShowPhotos={setShowPhotos}
        onExport={handleExport}
        showAdminLink={false}
      />
      <TreeToolbar
        treeRef={treeRef}
        isFullscreen={isFullscreen}
        onFullscreen={toggleFullscreen}
      />
      <div className="relative min-h-0 flex-1" ref={viewportRef} data-testid="design-lab-viewport">
        <ParchmentBackground />
        <PosterGoldFrame />
        <GoldRibbons />
        <HeritageBackdrop />
        {viewRoot && (
          <DesignLabTree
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
                <button type="button" className="underline" onClick={() => window.location.reload()}>
                  إعادة المحاولة
                </button>
              </p>
            )}
          </div>
        )}
      </div>
      <p className="shrink-0 bg-[#f4efe6] px-2 py-1.5 text-center text-[10px] leading-snug text-[#6b5c4a] md:text-xs">
        للموافقة على التصميم: راجع الشجرة كاملة ثم أبلغنا بالاعتماد أو الملاحظات —{" "}
        <span className="font-semibold">/design-lab</span>
        {stats ? ` — ${stats.total} شخص` : null}
      </p>
      <PersonModal
        person={person}
        open={selectedId !== null}
        loading={personLoading}
        onClose={closePerson}
        onNavigate={loadPerson}
        canEdit={false}
      />
    </div>
  );
}

function waitForTreeExportReady(timeoutMs = 120_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => {
      const ready = document.querySelector('[data-design-lab="true"][data-tree-ready="true"]');
      if (ready) resolve();
      else if (Date.now() - t0 > timeoutMs) reject(new Error("tree export timeout"));
      else requestAnimationFrame(tick);
    };
    tick();
  });
}