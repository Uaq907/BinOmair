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
  BRANCH_PLAQUE,
  BRANCH_STYLES,
  THEME,
  nodePillTextPoster,
  radialLuxuryPillFill,
  radialLuxuryPillText,
  type BranchKey,
} from "@/lib/branch-colors";
import { ROOT_HUB_RADIUS } from "@/lib/layout-hub-stem";
import {
  applyCollapsed,
  computeBranchMap,
  maxDepth,
  maxSiblingCount,
} from "@/lib/tree-ui";
import {
  capsuleLinkAnchors,
  posterOrthogonalBranchLink,
  classicFamilyBracket,
  ornateRadialLink,
} from "@/lib/ornate-links";
import { measureLayoutNode } from "@/lib/layout-node-metrics";
import {
  computeLayout,
  polarToScreen,
  type TreeLayoutStyle,
} from "@/lib/tree-layout-styles";
import type { LayoutBounds } from "@/lib/layout-bounds";
import {
  computeFitTransform,
  computePosterHubTransform,
  computeRootCenterTransform,
  constrainPanTransform,
  dynamicLevelGapMultiplier,
} from "@/lib/tree-auto-view";
import { appendPosterHubTrunk } from "@/lib/poster-hub-trunk";
import { rasterizeTreeSvg } from "@/lib/tree-svg-export";
import { nodeHeight as layoutNodeHeight, nodeWidth as layoutNodeWidth } from "@/lib/tree-node-size";
import { TREE_LABEL_FONT_FAMILY, treeLabelFont } from "@/lib/tree-label-font";

export type FamilyTreeHandle = {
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
  layoutStyle?: TreeLayoutStyle;
  /** هامش ملاءمة بين لوحات الإحصاء (للزائر العام) */
  fitViewportInset?: { horizontal: number; vertical: number };
  /** طلب ملاءمة واحدة بعد الرسم التالي (مثل تغيير شكل العرض) */
  autoFitOnLayout?: boolean;
  onViewReady?: () => void;
};

const nodeWidth = layoutNodeWidth;

const FamilyTree = forwardRef<FamilyTreeHandle, Props>(function FamilyTree(
  {
    root,
    showMalePhotos,
    onSelect,
    highlightId,
    searchQuery = "",
    collapsed,
    onToggleCollapse,
    layoutStyle = "cartesian",
    fitViewportInset,
    autoFitOnLayout = true,
    onViewReady,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const layoutRadiusRef = useRef(400);
  const layoutBoundsRef = useRef<LayoutBounds | null>(null);
  const rootLayoutPosRef = useRef({ x: 0, y: 0 });
  const fitBoundsRef = useRef<LayoutBounds | null>(null);
  const userAdjustedZoomRef = useRef(false);
  const savedTransformRef = useRef<d3.ZoomTransform | null>(null);
  const hasInitialFitRef = useRef(false);
  const onViewReadyRef = useRef(onViewReady);
  onViewReadyRef.current = onViewReady;
  const sizeRef = useRef({ w: 0, h: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  sizeRef.current = size;
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery), 280);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const viewportForFit = useCallback(() => {
    const fitVp = fitViewportInset
      ? {
          w: Math.max(280, size.w - fitViewportInset.horizontal * 2),
          h: Math.max(240, size.h - fitViewportInset.vertical * 2),
        }
      : size;
    const cx = fitViewportInset ? fitViewportInset.horizontal + fitVp.w / 2 : size.w / 2;
    const cy = fitViewportInset ? fitViewportInset.vertical + fitVp.h / 2 : size.h / 2;
    return { fitVp, cx, cy };
  }, [fitViewportInset, size]);

  const markViewReady = useCallback(() => {
    containerRef.current?.setAttribute("data-tree-ready", "true");
    if (!hasInitialFitRef.current) {
      hasInitialFitRef.current = true;
      onViewReadyRef.current?.();
    }
  }, []);

  const applyTransformTo = useCallback(
    (transform: d3.ZoomTransform, immediate: boolean) => {
      const svg = svgRef.current;
      const zoom = zoomBehaviorRef.current;
      if (!svg || !zoom) return;
      if (immediate) {
        d3.select(svg).call(zoom.transform, transform);
        markViewReady();
      } else {
        d3.select(svg).transition().duration(400).call(zoom.transform, transform).on("end", markViewReady);
      }
    },
    [markViewReady],
  );

  const applyFitAll = useCallback(
    (immediate: boolean) => {
      const box = fitBoundsRef.current ?? layoutBoundsRef.current;
      if (!box) return;
      const { fitVp, cx, cy } = viewportForFit();
      const { x, y, k } = computeFitTransform(box, fitVp, cx, cy, !fitViewportInset);
      applyTransformTo(d3.zoomIdentity.translate(x, y).scale(k), immediate);
    },
    [applyTransformTo, fitViewportInset, viewportForFit],
  );

  const applyCenterRoot = useCallback(
    (immediate: boolean) => {
      const { fitVp, cx, cy } = viewportForFit();
      const { x: rootX, y: rootY } = rootLayoutPosRef.current;
      const { x, y, k } = computeRootCenterTransform(rootX, rootY, fitVp, cx, cy);
      applyTransformTo(d3.zoomIdentity.translate(x, y).scale(k), immediate);
    },
    [applyTransformTo, viewportForFit],
  );

  const applyPosterHub = useCallback(
    (immediate: boolean) => {
      const { fitVp, cx, cy } = viewportForFit();
      const { x: rootX, y: rootY } = rootLayoutPosRef.current;
      const { x, y, k } = computePosterHubTransform(rootX, rootY, fitVp, cx, cy);
      applyTransformTo(d3.zoomIdentity.translate(x, y).scale(k), immediate);
    },
    [applyTransformTo, viewportForFit],
  );

  const restoreSavedTransform = useCallback((immediate: boolean) => {
    const svg = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    const saved = savedTransformRef.current;
    if (!svg || !zoom || !saved) return false;
    const markReady = () => containerRef.current?.setAttribute("data-tree-ready", "true");
    if (immediate) {
      d3.select(svg).call(zoom.transform, saved);
      markReady();
    } else {
      d3.select(svg).transition().duration(200).call(zoom.transform, saved).on("end", markReady);
    }
    return true;
  }, []);

  const filteredRoot = useMemo(() => filterTreeBySearch(root, debouncedSearch), [root, debouncedSearch]);
  const displayRoot = useMemo(() => {
    if (!filteredRoot) return null;
    return applyCollapsed(filteredRoot, collapsed);
  }, [filteredRoot, collapsed]);
  const branchMap = useMemo(
    () => (filteredRoot ? computeBranchMap(filteredRoot) : new Map()),
    [filteredRoot],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const cr = el.getBoundingClientRect();
      if (cr.width >= 64 && cr.height >= 64) {
        setSize({ w: cr.width, h: cr.height });
      }
    };
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    userAdjustedZoomRef.current = false;
    savedTransformRef.current = null;
    hasInitialFitRef.current = false;
    containerRef.current?.removeAttribute("data-tree-ready");
  }, [layoutStyle]);

  const fitView = useCallback(() => {
    userAdjustedZoomRef.current = false;
    applyFitAll(false);
  }, [applyFitAll]);

  const zoomBy = useCallback((factor: number) => {
    const svg = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svg || !zoom) return;
    const { w, h } = sizeRef.current;
    userAdjustedZoomRef.current = true;
    d3.select(svg).transition().duration(280).call(zoom.scaleBy, factor, [w / 2, h / 2]);
  }, []);

  const focusRoot = useCallback(() => {
    userAdjustedZoomRef.current = false;
    if (layoutStyle === "cartesian") applyPosterHub(false);
    else applyCenterRoot(false);
  }, [applyCenterRoot, applyPosterHub, layoutStyle]);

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
    zoomIn: () => zoomBy(1.28),
    zoomOut: () => zoomBy(1 / 1.28),
    fitView,
    focusRoot,
    getSvgElement: () => svgRef.current,
    exportTreeImage,
  }));

  const draw = useCallback(() => {
    if (!svgRef.current || !displayRoot) return;
    if (size.w < 64 || size.h < 64) return;

    const svgEl = svgRef.current;
    const zoomPrev = zoomBehaviorRef.current;
    if (svgEl && zoomPrev && hasInitialFitRef.current) {
      const t = d3.zoomTransform(svgEl);
      const hasView = t.k !== 1 || Math.abs(t.x) > 0.5 || Math.abs(t.y) > 0.5;
      if (userAdjustedZoomRef.current || (hasView && !autoFitOnLayout)) {
        savedTransformRef.current = t;
      }
    } else if (!autoFitOnLayout) {
      savedTransformRef.current = null;
    }

    containerRef.current?.removeAttribute("data-tree-ready");
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = size.w;
    const height = size.h;
    const siblingMax = maxSiblingCount(displayRoot);
    const isCompact = width < 768;
    const isPhone = width < 640;
    const depthMax = maxDepth(displayRoot);
    const density = isPhone ? 0.82 : isCompact ? 0.9 : 1;
    const fullCanvas = !fitViewportInset;
    const radialLuxury = layoutStyle === "radial";
    const posterBoost =
      layoutStyle === "cartesian" && !isPhone
        ? fullCanvas
          ? 0.94
          : 0.88
        : radialLuxury && !isPhone
          ? 1.14
          : 1;
    let gapMul = dynamicLevelGapMultiplier(siblingMax, depthMax, size, layoutStyle === "cartesian");
    if (fullCanvas && layoutStyle === "cartesian" && !collapsed.size && depthMax >= 5) {
      gapMul *= 0.94;
    }
    const levelCap =
      layoutStyle === "cartesian"
        ? fullCanvas
          ? depthMax <= 4
            ? 138
            : depthMax <= 6
              ? 152
              : 168
          : depthMax <= 4
            ? 124
            : depthMax <= 6
              ? 138
              : 152
        : depthMax <= 3
          ? 148
          : depthMax <= 5
            ? 168
            : 192;
    const levelBase =
      layoutStyle === "cartesian"
        ? 82 + depthMax * 2.2 + siblingMax * 0.92
        : 88 + depthMax * 3.6 + siblingMax * 1.25;
    let levelGap = Math.round(
      Math.max(layoutStyle === "cartesian" ? 92 : 98, Math.min(levelCap, levelBase)) *
        density *
        posterBoost *
        gapMul,
    );
    if (fullCanvas && radialLuxury) {
      levelGap = Math.round(levelGap * 1.1);
    } else if (fullCanvas && layoutStyle === "radial" && depthMax >= 5) {
      levelGap = Math.round(levelGap * (depthMax >= 7 ? 0.76 : 0.84));
    }
    if (fullCanvas && layoutStyle === "classic" && !collapsed.size && depthMax >= 5) {
      levelGap = Math.round(levelGap * 0.9);
    }
    const layoutCtx = filteredRoot
      ? { filteredRoot, collapsed, fastRadial: true }
      : undefined;
    const {
      mode,
      rootNode,
      extent,
      bounds: fitBounds,
      layoutBounds,
    } = computeLayout(
      layoutStyle,
      displayRoot,
      levelGap,
      depthMax,
      layoutCtx,
      branchMap,
      layoutStyle === "cartesian" ? null : fullCanvas ? size : null,
    );
    layoutRadiusRef.current = extent;
    fitBoundsRef.current = fitBounds;
    layoutBoundsRef.current = layoutBounds;
    const useClassicLinks = layoutStyle === "classic";
    const useRadial = mode === "radial";
    if (useRadial) {
      const hub = polarToScreen(rootNode.x, rootNode.y);
      rootLayoutPosRef.current = { x: hub.x, y: hub.y };
    } else {
      rootLayoutPosRef.current = { x: rootNode.x ?? 0, y: rootNode.y ?? 0 };
    }
    const posterStyle = layoutStyle === "cartesian";
    const heritagePoster = posterStyle || radialLuxury;

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g");

    zoomLayerRef.current = g;

    const defs = svg.append("defs");
    const centerGrad = defs.append("radialGradient").attr("id", "center-grad");
    centerGrad.append("stop").attr("offset", "0%").attr("stop-color", "#1e3558");
    centerGrad.append("stop").attr("offset", "70%").attr("stop-color", THEME.navy);
    centerGrad.append("stop").attr("offset", "100%").attr("stop-color", "#0a1422");

    const goldPipe = defs
      .append("linearGradient")
      .attr("id", "gold-pipe")
      .attr("gradientUnits", "userSpaceOnUse");
    goldPipe.append("stop").attr("offset", "0%").attr("stop-color", "#7a5c12");
    goldPipe.append("stop").attr("offset", "42%").attr("stop-color", "#e8c96a");
    goldPipe.append("stop").attr("offset", "100%").attr("stop-color", "#8b6914");

    defs
      .append("filter")
      .attr("id", "node-shadow")
      .attr("height", "150%")
      .attr("width", "150%")
      .append("feDropShadow")
      .attr("dx", 0)
      .attr("dy", 3)
      .attr("stdDeviation", 3)
      .attr("flood-color", "#14243d")
      .attr("flood-opacity", 0.22);

    const emboss = defs.append("filter").attr("id", "node-emboss").attr("height", "140%").attr("width", "140%");
    emboss.append("feDropShadow").attr("dx", 0).attr("dy", 2).attr("stdDeviation", 2).attr("flood-opacity", 0.18);
    emboss
      .append("feDropShadow")
      .attr("dx", 0)
      .attr("dy", -1)
      .attr("stdDeviation", 0)
      .attr("flood-color", "#ffffff")
      .attr("flood-opacity", 0.45);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.08, 8])
      .extent([
        [0, 0],
        [width, height],
      ])
      .constrain((transform) => {
        const next = constrainPanTransform(transform, { w: width, h: height }, layoutBounds);
        return d3.zoomIdentity.translate(next.x, next.y).scale(next.k);
      })
      .filter((event) => {
        if (event.type === "dblclick") return false;
        const t = event.target as Element | null;
        if (t?.closest?.("[data-collapse-btn]")) return false;
        return true;
      })
      .on("zoom", (event) => {
        if (event.sourceEvent) userAdjustedZoomRef.current = true;
        g.attr("transform", event.transform.toString());
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom as never);
    svg.call(zoom.transform as never, d3.zoomIdentity);

    if (useRadial) {
      const rings = g.append("g").attr("aria-hidden", "true");
      const ringMax = Math.min(depthMax + 2, 11);
      const innerRing = ROOT_HUB_RADIUS + 52;
      for (let ring = 1; ring <= ringMax; ring++) {
        const r =
          ring === 1 ? innerRing : innerRing + (ring - 1) * levelGap * (ring === 2 ? 0.72 : 0.66);
        rings
          .append("circle")
          .attr("r", r)
          .attr("fill", "none")
          .attr("stroke", THEME.gold)
          .attr("stroke-opacity", ring === 1 ? 0.2 : 0.11)
          .attr("stroke-width", ring === 1 ? 1.35 : 1)
          .attr("stroke-dasharray", ring <= 2 ? "none" : "4 9");
      }
    }

    if (posterStyle) {
      appendPosterHubTrunk(g, rootNode);
    }

    const linkColor = (d: d3.HierarchyPointLink<D3TreeNode>) => {
      if (useRadial) return THEME.gold;
      if (d.source.depth === 0) return THEME.gold;
      const key: BranchKey = branchMap.get(d.target.data.id) ?? "center";
      return BRANCH_STYLES[key].link;
    };

    const linkPaths = (d: d3.HierarchyPointLink<D3TreeNode>) => {
      if (useRadial) return ornateRadialLink(d.source, d.target, polarToScreen);
      const key: BranchKey = branchMap.get(d.target.data.id) ?? "center";
      if (posterStyle && layoutCtx) {
        const sDepth = Math.max(0, d.source.depth - 1);
        const tDepth = Math.max(0, d.target.depth - 1);
        const sSize = measureLayoutNode(d.source.data, sDepth, layoutCtx);
        const tSize = measureLayoutNode(d.target.data, tDepth, layoutCtx);
        const { sx, sy, tx, ty } = capsuleLinkAnchors(
          d.source,
          d.target,
          sSize,
          tSize,
        );
        return posterOrthogonalBranchLink(
          { x: sx, y: sy },
          { x: tx, y: ty },
          key,
          d.source.depth,
        );
      }
      return posterOrthogonalBranchLink(d.source, d.target, key, d.source.depth);
    };

    const linkLayer = g.append("g").attr("fill", "none");
    const posterLinks = posterStyle
      ? rootNode.links().filter((lnk) => {
          if (lnk.source.depth !== 0) return true;
          return lnk.target.data.data.firstName !== "محمد";
        })
      : rootNode.links();
    const links = posterLinks;

    if (posterStyle) {
      linkLayer
        .selectAll("path.pipe-shadow")
        .data(links)
        .join("path")
        .attr("class", "pipe-shadow")
        .attr("stroke", "#5c4510")
        .attr("stroke-width", (d) => (d.source.depth === 0 ? 5.4 : d.source.depth === 1 ? 4.6 : 3.8))
        .attr("stroke-opacity", 0.55)
        .attr("stroke-linecap", "round")
        .attr("stroke-linejoin", "round")
        .attr("d", linkPaths);
    }

    const classicHalfH = (node: d3.HierarchyPointNode<D3TreeNode>) => {
      if (node.data.data.isTreeRoot) return 142;
      return layoutNodeHeight(false, node.depth === 1, node.data.data.isDeceased) / 2;
    };

    if (useClassicLinks) {
      const families: d3.HierarchyPointLink<D3TreeNode>[][] = [];
      const grouped = new Map<string, d3.HierarchyPointLink<D3TreeNode>[]>();
      for (const lnk of rootNode.links()) {
        const id = lnk.source.data.id;
        const list = grouped.get(id);
        if (list) list.push(lnk);
        else grouped.set(id, [lnk]);
      }
      for (const family of grouped.values()) families.push(family);

      linkLayer
        .selectAll("path.pipe-main")
        .data(families)
        .join("path")
        .attr("class", "pipe-main")
        .attr("stroke", (family) => {
          const keys = new Set(
            family.map((lnk) => branchMap.get(lnk.target.data.id) ?? "center"),
          );
          if (keys.size === 1) {
            const key = family[0] ? (branchMap.get(family[0].target.data.id) ?? "center") : "center";
            return BRANCH_STYLES[key].link;
          }
          return THEME.gold;
        })
        .attr("stroke-width", (family) => {
          const depth = family[0]?.source.depth ?? 0;
          if (depth === 0) return 3.2;
          if (depth === 1) return 2.5;
          return 2;
        })
        .attr("stroke-opacity", (family) => ((family[0]?.source.depth ?? 0) === 0 ? 0.95 : 0.88))
        .attr("stroke-linecap", "round")
        .attr("stroke-linejoin", "round")
        .attr("d", (family) => {
          const source = family[0]?.source;
          if (!source) return "";
          return classicFamilyBracket(
            source,
            family.map((lnk) => ({
              x: lnk.target.x,
              y: lnk.target.y,
              halfH: classicHalfH(lnk.target),
            })),
            classicHalfH(source),
          );
        });
    } else {
      linkLayer
        .selectAll("path.pipe-main")
        .data(links)
        .join("path")
        .attr("class", "pipe-main")
        .attr("stroke", (d) => (posterStyle ? "url(#gold-pipe)" : linkColor(d)))
        .attr("stroke-width", (d) =>
          useRadial
            ? d.source.depth === 0
              ? 3.6
              : d.source.depth === 1
                ? 2.8
                : 2.1
            : posterStyle
              ? d.source.depth === 0
                ? 4.2
                : d.source.depth === 1
                  ? 3.5
                  : 2.8
              : d.source.depth === 0
                ? 3.2
                : d.source.depth === 1
                  ? 2.5
                  : 2,
        )
        .attr("stroke-opacity", (d) =>
          useRadial ? 0.92 : posterStyle ? 0.98 : d.source.depth === 0 ? 0.95 : 0.88,
        )
        .attr("stroke-linecap", "round")
        .attr("stroke-linejoin", "round")
        .attr("d", linkPaths);
    }

    if (posterStyle) {
      const joints = g.append("g").attr("aria-hidden", "true");
      links.forEach((lnk) => {
        if (lnk.source.depth > 2) return;
        const pathD = linkPaths(lnk);
        const elbowMatch = pathD.match(/[VH](-?[\d.]+)[\s,]+H(-?[\d.]+)/);
        const joint = elbowMatch
          ? { x: parseFloat(elbowMatch[2]), y: parseFloat(elbowMatch[1]) }
          : { x: (lnk.source.x + lnk.target.x) / 2, y: (lnk.source.y + lnk.target.y) / 2 };
        joints
          .append("circle")
          .attr("cx", joint.x)
          .attr("cy", joint.y)
          .attr("r", lnk.source.depth === 0 ? 5 : 3.5)
          .attr("fill", THEME.gold)
          .attr("stroke", "#fff8e8")
          .attr("stroke-width", 0.9)
          .attr("opacity", 0.9);
        if (lnk.source.depth <= 1) {
          joints
            .append("path")
            .attr(
              "transform",
              `translate(${joint.x - 6},${joint.y - 4})`,
            )
            .attr("d", "M2,6 Q6,0 10,6 Q6,10 2,6")
            .attr("fill", THEME.gold)
            .attr("fill-opacity", 0.45)
            .attr("stroke", "#a67c15")
            .attr("stroke-width", 0.6);
        }
      });
    }

    if (useRadial && rootNode.descendants().length < 140) {
      const joints = g.append("g").attr("aria-hidden", "true");
      rootNode.links().forEach((lnk) => {
        const pt = polarToScreen(lnk.source.x, lnk.source.y);
        joints
          .append("circle")
          .attr("cx", pt.x)
          .attr("cy", pt.y)
          .attr("r", lnk.source.depth === 0 ? 5.5 : 3.8)
          .attr("fill", THEME.gold)
          .attr("stroke", "#fff8e8")
          .attr("stroke-width", 0.8)
          .attr("opacity", 0.88);
      });
    }

    const node = g
      .append("g")
      .selectAll("g")
      .data(rootNode.descendants())
      .join("g")
      .attr("transform", (d) => {
        if (useRadial) {
          const deg = (d.x * 180) / Math.PI - 90;
          return `rotate(${deg}) translate(${d.y},0) rotate(${-deg})`;
        }
        return `translate(${d.x},${d.y})`;
      });

    const styleFor = (id: string, p: TreePerson): BranchKey =>
      branchMap.get(id) ?? (p.isTreeRoot ? "center" : "mohammed");

    node.each(function (d) {
      const gNode = d3.select(this);
      const branch = styleFor(d.data.id, d.data.data);
      const styles = BRANCH_STYLES[branch];
      const isRoot = d.data.data.isTreeRoot;
      const isMainTier = d.depth === 1 && !isRoot;
      const deceased = d.data.data.isDeceased;
      const canCollapse = Boolean(filteredRoot && findNode(filteredRoot, d.data.id)?.children?.length);
      const folded = canCollapse && collapsed.has(d.data.id);
      const rootLabel =
        d.data.data.treeDisplayName?.trim() || d.data.name?.trim() || "بن عمير آل علي";
      const name = folded ? `${d.data.name} …` : isRoot && posterStyle ? rootLabel : d.data.name;
      const nw = nodeWidth(name, isRoot, isMainTier ? "main" : "normal");
      const nh = layoutNodeHeight(isRoot, isMainTier, deceased);

      if (isRoot) {
        const halo = gNode.append("g").attr("aria-hidden", "true");
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          halo
            .append("line")
            .attr("x1", Math.sin(a) * 132)
            .attr("y1", -Math.cos(a) * 132)
            .attr("x2", Math.sin(a) * 144)
            .attr("y2", -Math.cos(a) * 144)
            .attr("stroke", THEME.gold)
            .attr("stroke-width", i % 3 === 0 ? 2 : 1)
            .attr("opacity", 0.55);
        }
        gNode
          .append("circle")
          .attr("r", 142)
          .attr("fill", "none")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 1.5)
          .attr("stroke-dasharray", "4 6")
          .attr("opacity", 0.35);
        const hubRx = posterStyle ? 162 : 136;
        const hubRy = posterStyle ? 128 : 136;
        gNode
          .append("ellipse")
          .attr("rx", hubRx)
          .attr("ry", hubRy)
          .attr("fill", "url(#center-grad)")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", posterStyle ? 5 : 4.5)
          .attr("filter", "url(#node-shadow)");
        gNode
          .append("ellipse")
          .attr("rx", hubRx - 10)
          .attr("ry", hubRy - 10)
          .attr("fill", "none")
          .attr("stroke", "#fff")
          .attr("stroke-width", 0.6)
          .attr("opacity", 0.15);
      }

      if (isMainTier && (heritagePoster || useRadial)) {
        const outer = 8;
        gNode
          .append("rect")
          .attr("x", -nw / 2 - outer)
          .attr("y", -nh / 2 - outer)
          .attr("width", nw + outer * 2)
          .attr("height", nh + outer * 2)
          .attr("rx", nh / 2 + outer)
          .attr("fill", "none")
          .attr("stroke", styles.stroke)
          .attr("stroke-width", 1.75)
          .attr("stroke-dasharray", "4 3")
          .attr("opacity", 0.55);
        gNode
          .append("rect")
          .attr("x", -nw / 2 - 3)
          .attr("y", -nh / 2 - 3)
          .attr("width", nw + 6)
          .attr("height", nh + 6)
          .attr("rx", nh / 2 + 3)
          .attr("fill", "none")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 1.25)
          .attr("opacity", 0.7);
      }

      const borderW = highlightId === d.data.id ? 2.6 : isMainTier ? 2.4 : 2;
      const strokeColor =
        highlightId === d.data.id
          ? THEME.gold
          : deceased
            ? "#6b7280"
            : useRadial && isMainTier && branch !== "center"
              ? BRANCH_PLAQUE[branch].border
              : useRadial && d.depth >= 2
                ? branch === "mohammed"
                  ? "#c9a227"
                  : branch === "khalifa"
                    ? "#8b4a2b"
                    : "#1f6b4a"
                : isMainTier && posterStyle && branch !== "center"
                  ? BRANCH_PLAQUE[branch].border
                  : isRoot
                    ? THEME.gold
                    : styles.stroke;
      const pillFill = useRadial
        ? radialLuxuryPillFill(branch, d.depth, isMainTier, deceased)
        : deceased
          ? "#e4e0da"
          : posterStyle && isMainTier && branch !== "center"
            ? branch === "mohammed"
              ? "#e8c25a"
              : branch === "ali"
                ? "#3d9970"
                : "#b87a52"
            : posterStyle && branch !== "center"
              ? isMainTier
                ? branch === "mohammed"
                  ? "#e8c96a"
                  : branch === "ali"
                    ? "#5cb88a"
                    : "#c9956a"
                : "#fff9ed"
              : BRANCH_STYLES[branch].fill;
      const color = isRoot
        ? "#f5e6b8"
        : useRadial
          ? radialLuxuryPillText(branch, d.depth, isMainTier, deceased)
          : posterStyle
            ? nodePillTextPoster(branch, deceased, isMainTier)
            : deceased
              ? "#4b5563"
              : styles.text;
      const fs = isRoot
        ? useRadial
          ? 20
          : posterStyle
            ? 21
            : 22
        : isMainTier
          ? useRadial
            ? 26
            : posterStyle
              ? 24
              : 28
          : isCompact
            ? 19
            : heritagePoster
              ? fullCanvas
                ? 23
                : 21
              : 20;

      const hit = gNode
        .append("g")
        .attr("data-node-hit", "true")
        .style("cursor", "pointer")
        .on("click", (event) => {
          event.stopPropagation();
          onSelect(d.data.id);
        });

      const heavyShadow =
        isMainTier || d.depth <= 2 || highlightId === d.data.id || isRoot;
      if (!isRoot) {
        const pill = hit
          .append("rect")
          .attr("x", -nw / 2)
          .attr("y", -nh / 2)
          .attr("width", nw)
          .attr("height", nh)
          .attr("rx", nh / 2)
          .attr("fill", pillFill)
          .attr("stroke", strokeColor)
          .attr("stroke-width", borderW)
          .attr("stroke-dasharray", deceased ? "5 3" : null)
          .attr("filter", heavyShadow ? "url(#node-shadow)" : null);
        if (posterStyle && !isMainTier && !deceased) {
          hit
            .insert("rect", "text")
            .attr("x", -nw / 2 + 3)
            .attr("y", -nh / 2 + 3)
            .attr("width", nw - 6)
            .attr("height", nh - 6)
            .attr("rx", Math.max(8, nh / 2 - 3))
            .attr("fill", "none")
            .attr("stroke", "#f5e6b8")
            .attr("stroke-width", 1)
            .attr("stroke-opacity", 0.5)
            .attr("pointer-events", "none");
        }
      }

      const labelY = isRoot ? 28 : deceased ? -6 : 0;
      const label = hit
        .append("text")
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "central")
        .attr("y", labelY)
        .attr("class", "tree-node-label")
        .style("font-family", TREE_LABEL_FONT_FAMILY)
        .style("direction", "rtl")
        .attr("font-size", fs)
        .attr("font-weight", isRoot || isMainTier ? 700 : 600)
        .attr("fill", color)
        .attr("pointer-events", "none")
        .text(name);

      if (deceased && !isRoot) {
        hit
          .append("text")
          .attr("text-anchor", "middle")
          .attr("dominant-baseline", "central")
          .attr("y", 14)
          .attr("class", "tree-node-label")
          .style("font-family", TREE_LABEL_FONT_FAMILY)
          .attr("font-size", 11)
          .attr("fill", "#6b7280")
          .attr("pointer-events", "none")
          .text("رحمه الله");
      }

      if (isRoot) {
        hit
          .append("text")
          .attr("text-anchor", "middle")
          .attr("y", 52)
          .attr("class", "tree-node-label")
          .style("font-family", TREE_LABEL_FONT_FAMILY)
          .attr("font-size", 10)
          .attr("fill", THEME.gold)
          .attr("opacity", 0.85)
          .attr("pointer-events", "none")
          .text("◆ ─── ◆");
        label.attr("y", 18);
      }

      if (canCollapse) {
        const bx = nw / 2 - 2;
        const by = isRoot ? -nh / 2 - 4 : -nh / 2 + 2;
        const expanded = !collapsed.has(d.data.id);
        const btn = gNode
          .append("g")
          .attr("data-collapse-btn", "true")
          .attr("transform", `translate(${bx},${by})`)
          .style("cursor", "pointer")
          .on("click", (event) => {
            event.stopPropagation();
            onToggleCollapse(d.data.id);
          });
        btn
          .append("circle")
          .attr("r", isCompact ? 14 : 11)
          .attr("fill", "#fffef9")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 2)
          .attr("filter", "url(#node-shadow)");
        btn
          .append("text")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("class", "tree-node-label")
          .style("font-family", TREE_LABEL_FONT_FAMILY)
          .attr("font-size", isCompact ? 16 : 14)
          .attr("font-weight", 700)
          .attr("fill", styles.stroke)
          .text(expanded ? "−" : "+");
      }

      const p: TreePerson = d.data.data;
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
          .attr("x", -nw / 2 - 18)
          .attr("y", -14)
          .attr("width", 26)
          .attr("height", 26)
          .attr("clip-path", "circle(13px at 13px 13px)");
      }
    });

    const shouldFit =
      !userAdjustedZoomRef.current &&
      (autoFitOnLayout || !hasInitialFitRef.current);

    const finishView = () => {
      if (shouldFit) {
        savedTransformRef.current = null;
        if (layoutStyle === "cartesian") {
          applyPosterHub(true);
        } else if (layoutStyle === "classic") {
          applyFitAll(true);
        } else {
          applyCenterRoot(true);
        }
        return;
      }
      if (savedTransformRef.current && restoreSavedTransform(true)) return;
      containerRef.current?.setAttribute("data-tree-ready", "true");
    };

    requestAnimationFrame(() => {
      requestAnimationFrame(finishView);
    });
  }, [
    autoFitOnLayout,
    restoreSavedTransform,
    branchMap,
    collapsed,
    displayRoot,
    filteredRoot,
    fitViewportInset,
    highlightId,
    onSelect,
    onToggleCollapse,
    showMalePhotos,
    size,
    layoutStyle,
    applyCenterRoot,
    applyFitAll,
    applyPosterHub,
  ]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onResize = () => {
      if (userAdjustedZoomRef.current) return;
      window.requestAnimationFrame(() => {
        if (layoutStyle === "cartesian") applyPosterHub(true);
        else if (layoutStyle === "classic") applyFitAll(true);
        else applyCenterRoot(true);
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyCenterRoot, applyFitAll, applyPosterHub, layoutStyle]);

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
    >
      <svg ref={svgRef} className="h-full w-full" aria-label="شجرة العائلة" />
    </div>
  );
});

export default FamilyTree;

function findNode(root: D3TreeNode, id: string): D3TreeNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const f = findNode(c, id);
    if (f) return f;
  }
  return null;
}
