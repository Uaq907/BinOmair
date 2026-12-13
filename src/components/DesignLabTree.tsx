"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import * as d3 from "d3";
import type { D3TreeNode, TreePerson } from "@/lib/tree";
import { filterTreeBySearch } from "@/lib/tree";
import {
  BRANCH_STYLES,
  THEME,
  nodePillTextPoster,
  type BranchKey,
} from "@/lib/branch-colors";
import { applyCollapsed, computeBranchMap } from "@/lib/tree-ui";
import { layoutDesignLabSeats } from "@/lib/design-lab/seat-tree-layout";
import { familyBracket, partitionFatherLinks } from "@/lib/ornate-links";
import { boundsFromDesignLayout } from "@/lib/design-lab/bounds";
import { measureDesignSeat } from "@/lib/design-lab/metrics";
import type { LayoutBounds } from "@/lib/layout-bounds";
import { layoutDisplayName, type LayoutMeasureContext } from "@/lib/layout-node-metrics";
import {
  computeFitTransform,
  computeRootCenterTransform,
  constrainPanTransform,
} from "@/lib/tree-auto-view";
import { rasterizeTreeSvg } from "@/lib/tree-svg-export";
import { TREE_LABEL_FONT_FAMILY, treeLabelFont } from "@/lib/tree-label-font";
import { DESIGN_LAB_LAYOUT_VERSION } from "@/lib/design-lab/version";

export type DesignLabTreeHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  focusRoot: () => void;
  getSvgElement: () => SVGSVGElement | null;
  exportTreeImage: (
    mime: "image/png" | "image/jpeg",
    pixelRatio?: number,
  ) => Promise<{ dataUrl: string; width: number; height: number }>;
};

type Props = {
  root: D3TreeNode;
  showMalePhotos: boolean;
  onSelect: (id: string) => void;
  highlightId?: string | null;
  searchQuery?: string;
  collapsed: Set<string>;
  onToggleCollapse: (id: string) => void;
  onViewReady?: () => void;
};

type LaidNode = {
  id: string;
  x: number;
  y: number;
  depth: number;
  data: D3TreeNode;
  parentId: string | null;
};

const DesignLabTree = forwardRef<DesignLabTreeHandle, Props>(function DesignLabTree(
  {
    root,
    showMalePhotos,
    onSelect,
    highlightId,
    searchQuery = "",
    collapsed,
    onToggleCollapse,
    onViewReady,
  },
  ref,
) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const layoutBoundsRef = useRef<LayoutBounds | null>(null);
  const rootPosRef = useRef({ x: 0, y: 0 });
  const hasInitialFitRef = useRef(false);
  const userAdjustedZoomRef = useRef(false);
  const onViewReadyRef = useRef(onViewReady);
  onViewReadyRef.current = onViewReady;

  const [size, setSize] = useState({ w: 0, h: 0 });

  const filteredRoot = useMemo(() => filterTreeBySearch(root, searchQuery), [root, searchQuery]);
  const displayRoot = useMemo(() => {
    if (!filteredRoot) return null;
    return applyCollapsed(filteredRoot, collapsed);
  }, [filteredRoot, collapsed]);
  const branchMap = useMemo(
    () => (filteredRoot ? computeBranchMap(filteredRoot) : new Map<string, BranchKey>()),
    [filteredRoot],
  );

  const layoutBundle = useMemo(() => {
    if (!displayRoot || !filteredRoot) return null;
    const positions = layoutDesignLabSeats(displayRoot, branchMap, collapsed);
    const ctx: LayoutMeasureContext = {
      filteredRoot,
      collapsed,
      designLab: true,
    };
    const nodes: LaidNode[] = [];
    const walk = (n: D3TreeNode, depth: number, parentId: string | null) => {
      const p = positions.get(n.id);
      if (p) nodes.push({ id: n.id, x: p.x, y: p.y, depth, data: n, parentId });
      for (const c of n.children ?? []) walk(c, depth + 1, n.id);
    };
    walk(displayRoot, 0, null);
    const links = nodes
      .filter((n) => n.parentId)
      .map((n) => ({
        source: nodes.find((x) => x.id === n.parentId)!,
        target: n,
      }))
      .filter((l) => l.source);
    const layoutBounds = boundsFromDesignLayout(displayRoot, positions, ctx, 56);
    const hub = positions.get(displayRoot.id) ?? { x: 0, y: 0 };
    rootPosRef.current = hub;
    return { nodes, links, layoutBounds, ctx, version: DESIGN_LAB_LAYOUT_VERSION };
  }, [branchMap, collapsed, displayRoot, filteredRoot]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const cr = el.getBoundingClientRect();
      if (cr.width >= 64 && cr.height >= 64) setSize({ w: cr.width, h: cr.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const applyFit = useCallback(
    (immediate: boolean, mode: "fit" | "hub" = "fit") => {
      const bounds = layoutBoundsRef.current;
      const svg = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      if (!bounds || !svg || !zoom) return;
      const hub = rootPosRef.current;
      const fitted = computeFitTransform(bounds, size, size.w / 2, size.h / 2, true);
      const readable = fitted.k < 0.55;
      const { x, y, k } =
        mode === "hub"
          ? computeRootCenterTransform(hub.x, hub.y, size, size.w / 2, size.h / 2)
          : readable
            ? {
                k: 0.82,
                x: size.w / 2 - hub.x * 0.82,
                y: Math.max(72, size.h * 0.14) - hub.y * 0.82,
              }
            : fitted;
      const transform = d3.zoomIdentity.translate(x, y).scale(k);
      if (immediate) {
        d3.select(svg).call(zoom.transform, transform);
        containerRef.current?.setAttribute("data-tree-ready", "true");
        if (!hasInitialFitRef.current) {
          hasInitialFitRef.current = true;
          onViewReadyRef.current?.();
        }
      } else {
        d3.select(svg)
          .transition()
          .duration(380)
          .call(zoom.transform, transform)
          .on("end", () => {
            containerRef.current?.setAttribute("data-tree-ready", "true");
            onViewReadyRef.current?.();
          });
      }
    },
    [size],
  );

  const zoomBy = useCallback((factor: number) => {
    const svg = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svg || !zoom) return;
    userAdjustedZoomRef.current = true;
    const w = size.w;
    const h = size.h;
    d3.select(svg).transition().duration(260).call(zoom.scaleBy, factor, [w / 2, h / 2]);
  }, [size]);

  const fitView = useCallback(() => {
    userAdjustedZoomRef.current = false;
    applyFit(false);
  }, [applyFit]);

  const focusRoot = useCallback(() => {
    userAdjustedZoomRef.current = false;
    applyFit(true, "hub");
  }, [applyFit]);

  const exportTreeImage = useCallback(
    async (mime: "image/png" | "image/jpeg", pixelRatio = 4) => {
      const svg = svgRef.current;
      const bounds = layoutBoundsRef.current;
      if (!svg || !bounds) throw new Error("الشجرة غير جاهزة للتصدير");
      return rasterizeTreeSvg(svg, bounds, pixelRatio, mime);
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    zoomIn: () => zoomBy(1.26),
    zoomOut: () => zoomBy(1 / 1.26),
    fitView,
    focusRoot,
    getSvgElement: () => svgRef.current,
    exportTreeImage,
  }));

  useEffect(() => {
    if (!svgRef.current || !layoutBundle || size.w < 64) return;
    containerRef.current?.removeAttribute("data-tree-ready");

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    layoutBoundsRef.current = layoutBundle.layoutBounds;

    const g = svg
      .attr("width", size.w)
      .attr("height", size.h)
      .attr("viewBox", `0 0 ${size.w} ${size.h}`)
      .append("g");

    const defs = svg.append("defs");
    const goldGrad = defs
      .append("linearGradient")
      .attr("id", "dl-gold")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "100%")
      .attr("y2", "0%");
    goldGrad.append("stop").attr("offset", "0%").attr("stop-color", "#e8d48a");
    goldGrad.append("stop").attr("offset", "50%").attr("stop-color", THEME.gold);
    goldGrad.append("stop").attr("offset", "100%").attr("stop-color", "#8b6914");

    defs
      .append("filter")
      .attr("id", "dl-shadow")
      .append("feDropShadow")
      .attr("dx", 0)
      .attr("dy", 2)
      .attr("stdDeviation", 2.5)
      .attr("flood-color", "#1a1206")
      .attr("flood-opacity", 0.28);

    const branchOf = (id: string, p: TreePerson): BranchKey =>
      branchMap.get(id) ?? (p.isTreeRoot ? "center" : "mohammed");

    const linkG = g.append("g").attr("fill", "none").attr("stroke-linecap", "round");

    const seatFamilies = partitionFatherLinks(
      layoutBundle.links,
      (link) => link.source.id,
      (link) => link.source.depth,
      (link) => link.target.data.data.firstName ?? "",
      (link) => link.target.x,
    );
    for (const family of seatFamilies) {
      const source = family[0]?.source;
      if (!source) continue;
      const sourceSize = measureDesignSeat(
        source.data,
        Math.max(0, source.depth - 1),
        layoutBundle.ctx,
        { isTreeRoot: source.data.data.isTreeRoot },
      );
      const d = familyBracket(
        source,
        family.map((link) => {
          const size = measureDesignSeat(
            link.target.data,
            Math.max(0, link.target.depth - 1),
            layoutBundle.ctx,
          );
          return {
            x: link.target.x,
            y: link.target.y,
            halfH: size.h / 2,
            halfW: size.w / 2,
          };
        }),
        source.data.data.isTreeRoot ? sourceSize.h * 0.42 : sourceSize.h / 2,
        sourceSize.w / 2,
      );
      linkG
        .append("path")
        .attr("d", d)
        .attr("stroke", "url(#dl-gold)")
        .attr("stroke-width", 3.2)
        .attr("opacity", 0.92);
    }

    const nodeG = g
      .append("g")
      .selectAll("g")
      .data(layoutBundle.nodes)
      .join("g")
      .attr("transform", (d) => `translate(${d.x},${d.y})`)
      .style("cursor", "pointer")
      .on("click", (_, d) => onSelect(d.data.id));

    nodeG.each(function (d) {
      const gNode = d3.select(this);
      const p = d.data.data;
      const branch = branchOf(d.id, p);
      const styles = BRANCH_STYLES[branch];
      const isRoot = p.isTreeRoot;
      const isMain = d.depth === 1 && !isRoot;
      const deceased = p.isDeceased;
      const label = layoutBundle.ctx
        ? layoutDisplayName(d.data, layoutBundle.ctx)
        : d.data.name;
      const seat = measureDesignSeat(d.data, Math.max(0, d.depth - 1), layoutBundle.ctx, {
        isTreeRoot: isRoot,
      });
      const nw = seat.w - 28;
      const nh = seat.h - 20;
      const fs = isRoot ? (label.length > 14 ? 17 : 22) : isMain ? 18 : 16;

      if (isRoot) {
        gNode
          .append("ellipse")
          .attr("rx", nw / 2 + 8)
          .attr("ry", nh / 2 + 10)
          .attr("fill", "#14243d")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 4)
          .attr("filter", "url(#dl-shadow)");
      } else {
        gNode
          .append("rect")
          .attr("x", -nw / 2)
          .attr("y", -nh / 2)
          .attr("width", nw)
          .attr("height", nh)
          .attr("rx", nh / 2)
          .attr("fill", styles.fill)
          .attr("stroke", styles.stroke)
          .attr("stroke-width", isMain ? 3 : 2.25)
          .attr("filter", "url(#dl-shadow)");
      }

      if (deceased && !isRoot) {
        gNode
          .append("rect")
          .attr("x", -nw / 2)
          .attr("y", -nh / 2)
          .attr("width", nw)
          .attr("height", nh)
          .attr("rx", nh / 2)
          .attr("fill", "#000")
          .attr("opacity", 0.12);
      }

      if (highlightId === d.id) {
        gNode
          .append("rect")
          .attr("x", -nw / 2 - 4)
          .attr("y", -nh / 2 - 4)
          .attr("width", nw + 8)
          .attr("height", nh + 8)
          .attr("rx", nh / 2 + 4)
          .attr("fill", "none")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 2.5);
      }

      gNode
        .append("text")
        .attr("text-anchor", "middle")
        .attr("dy", "0.35em")
        .attr("class", "tree-node-label")
        .style("font-family", TREE_LABEL_FONT_FAMILY)
        .attr("font-size", fs)
        .attr("font-weight", 700)
        .attr("fill", isRoot ? nodePillTextPoster("center", false, true) : styles.stroke)
        .text(label);

      const full = layoutBundle.ctx.filteredRoot;
      const hasKids = Boolean(
        full &&
          (function find(n: D3TreeNode): D3TreeNode | null {
            if (n.id === d.id) return n;
            for (const c of n.children ?? []) {
              const f = find(c);
              if (f) return f;
            }
            return null;
          })(full)?.children?.length,
      );
      if (hasKids) {
        const folded = collapsed.has(d.id);
        gNode
          .append("circle")
          .attr("cx", nw / 2 - 6)
          .attr("cy", 0)
          .attr("r", 11)
          .attr("fill", "#fff")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 1.5)
          .style("pointer-events", "all")
          .on("click", (ev) => {
            ev.stopPropagation();
            onToggleCollapse(d.id);
          });
        gNode
          .append("text")
          .attr("x", nw / 2 - 6)
          .attr("dy", "0.35em")
          .attr("text-anchor", "middle")
          .attr("font-size", 14)
          .attr("font-weight", 800)
          .attr("fill", "#14243d")
          .style("pointer-events", "none")
          .text(folded ? "+" : "−");
      }

      if (
        !isRoot &&
        showMalePhotos &&
        p.gender === "MALE" &&
        p.photoUrl &&
        p.showPhotoPublic &&
        d.depth <= 5
      ) {
        gNode
          .append("image")
          .attr("href", p.photoUrl)
          .attr("x", -nw / 2 - 16)
          .attr("y", -14)
          .attr("width", 26)
          .attr("height", 26)
          .attr("clip-path", "circle(13px at 13px 13px)");
      }
    });

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.04, 6])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      })
      .filter((event) => {
        if (event.type === "dblclick") return false;
        return !event.ctrlKey && !event.button;
      });

    zoomBehaviorRef.current = zoom;
    const svgEl = svgRef.current;
    d3.select(svgEl).call(zoom).on("dblclick.zoom", null);

    d3.select(svgEl).on("zoom.end", () => {
      const bounds = layoutBoundsRef.current;
      if (!bounds) return;
      const t = d3.zoomTransform(svgEl);
      const next = constrainPanTransform(t, size, bounds);
      if (next.x !== t.x || next.y !== t.y) {
        d3.select(svgEl).call(zoom.transform, d3.zoomIdentity.translate(next.x, next.y).scale(next.k));
      }
    });

    requestAnimationFrame(() => {
      if (!userAdjustedZoomRef.current) {
        applyFit(true, "fit");
      } else containerRef.current?.setAttribute("data-tree-ready", "true");
    });
  }, [
    applyFit,
    branchMap,
    collapsed,
    highlightId,
    layoutBundle,
    onSelect,
    onToggleCollapse,
    showMalePhotos,
    size,
  ]);

  if (!displayRoot) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-center text-gray-500">لا توجد نتائج للبحث.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`tree-canvas relative h-full w-full overflow-hidden bg-transparent ${treeLabelFont.className}`}
      data-tree-canvas
      data-design-lab="true"
      data-layout-version={DESIGN_LAB_LAYOUT_VERSION}
    >
      <svg ref={svgRef} className="h-full w-full" aria-label="مختبر شجرة العائلة" />
    </div>
  );
});

export default DesignLabTree;