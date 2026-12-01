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
import { BRANCH_STYLES, THEME, type BranchKey } from "@/lib/branch-colors";
import {
  applyCollapsed,
  computeBranchMap,
  maxDepth,
  maxSiblingCount,
} from "@/lib/tree-ui";

export type FamilyTreeHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  getSvgElement: () => SVGSVGElement | null;
};

type Props = {
  root: D3TreeNode;
  showMalePhotos: boolean;
  onSelect: (id: string) => void;
  highlightId?: string | null;
  searchQuery?: string;
  collapsed: Set<string>;
  onToggleCollapse: (id: string) => void;
};

const FONT = '"Noto Sans Arabic", Tahoma, Arial, sans-serif';

function nodeWidth(name: string, isRoot: boolean) {
  const base = isRoot ? 168 : Math.max(56, name.length * 10 + 28);
  return Math.min(base, 200);
}

const FamilyTree = forwardRef<FamilyTreeHandle, Props>(function FamilyTree(
  {
    root,
    showMalePhotos,
    onSelect,
    highlightId,
    searchQuery = "",
    collapsed,
    onToggleCollapse,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const layoutRadiusRef = useRef(400);
  const [size, setSize] = useState({ w: 1200, h: 800 });

  const filteredRoot = useMemo(() => filterTreeBySearch(root, searchQuery), [root, searchQuery]);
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
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr) setSize({ w: cr.width, h: cr.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitView = useCallback(() => {
    const svg = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    const g = zoomLayerRef.current;
    if (!svg || !zoom || !g) return;
    let bounds = (g.node() as SVGGElement).getBBox();
    if (bounds.width < 8 || bounds.height < 8) {
      const r = layoutRadiusRef.current + 120;
      bounds = { x: -r, y: -r, width: r * 2, height: r * 2 } as DOMRect;
    }
    const scale = Math.min(
      0.88 / Math.max(bounds.width / size.w, bounds.height / size.h),
      4,
    );
    const midX = bounds.x + bounds.width / 2;
    const midY = bounds.y + bounds.height / 2;
    const transform = d3.zoomIdentity.translate(-midX * scale, -midY * scale).scale(scale);
    d3.select(svg).transition().duration(450).call(zoom.transform, transform);
  }, [size.h, size.w]);

  const zoomBy = useCallback((factor: number) => {
    const svg = svgRef.current;
    const zoom = zoomBehaviorRef.current;
    if (!svg || !zoom) return;
    d3.select(svg).transition().duration(280).call(zoom.scaleBy, factor);
  }, []);

  useImperativeHandle(ref, () => ({
    zoomIn: () => zoomBy(1.28),
    zoomOut: () => zoomBy(1 / 1.28),
    fitView,
    getSvgElement: () => svgRef.current,
  }));

  const draw = useCallback(() => {
    if (!svgRef.current || !displayRoot) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = size.w;
    const height = size.h;
    const siblingMax = maxSiblingCount(displayRoot);
    const isCompact = width < 768;
    const levelGap = Math.max(112, Math.min(220, 98 + siblingMax * 6));
    const depthMax = maxDepth(displayRoot);
    const radius = Math.max(depthMax * levelGap + 100, Math.min(width, height) / 2 - 20);
    layoutRadiusRef.current = radius;

    const hierarchy = d3.hierarchy(displayRoot, (d) => d.children);
    const tree = d3
      .tree<D3TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => {
        const sibs = a.parent?.children?.length ?? 1;
        const sameParent = a.parent === b.parent;
        const spread = sameParent ? 1.35 + sibs * 0.16 : 2.2;
        return (spread / Math.max(a.depth, 1)) * (isCompact ? 1.75 : 1.5);
      });

    tree(hierarchy);
    const rootNode = hierarchy as d3.HierarchyPointNode<D3TreeNode>;
    rootNode.each((d) => {
      d.y = d.depth * levelGap;
    });

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${width / 2},${height / 2})`);

    zoomLayerRef.current = g;

    const defs = svg.append("defs");
    defs
      .append("filter")
      .attr("id", "node-shadow")
      .attr("height", "140%")
      .append("feDropShadow")
      .attr("dx", 0)
      .attr("dy", 2)
      .attr("stdDeviation", 2.5)
      .attr("flood-color", "#14243d")
      .attr("flood-opacity", 0.2);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 6])
      .filter((event) => {
        if (event.type === "dblclick") return false;
        const t = event.target as Element | null;
        if (t?.closest?.("[data-collapse-btn]")) return false;
        return true;
      })
      .on("zoom", (event) => {
        g.attr("transform", `translate(${width / 2},${height / 2}) ${event.transform}`);
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom as never);
    svg.call(zoom.transform as never, d3.zoomIdentity.scale(isCompact ? 0.75 : 0.82));

    const linkColor = (d: d3.HierarchyPointLink<D3TreeNode>) => {
      const key: BranchKey = branchMap.get(d.target.data.id) ?? "center";
      return BRANCH_STYLES[key].link;
    };

    g.append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(rootNode.links())
      .join("path")
      .attr("stroke", (d) => linkColor(d))
      .attr("stroke-width", (d) => (d.target.depth <= 1 ? 2.2 : 1.35))
      .attr("stroke-opacity", 0.78)
      .attr(
        "d",
        d3
          .linkRadial<
            d3.HierarchyPointLink<D3TreeNode>,
            d3.HierarchyPointNode<D3TreeNode>
          >()
          .angle((d) => d.x)
          .radius((d) => d.y),
      );

    const node = g
      .append("g")
      .selectAll("g")
      .data(rootNode.descendants())
      .join("g")
      .attr("transform", (d) => {
        const deg = (d.x * 180) / Math.PI - 90;
        return `rotate(${deg}) translate(${d.y},0) rotate(${-deg})`;
      });

    const styleFor = (id: string, p: TreePerson): BranchKey =>
      branchMap.get(id) ?? (p.isTreeRoot ? "center" : "mohammed");

    node.each(function (d) {
      const gNode = d3.select(this);
      const branch = styleFor(d.data.id, d.data.data);
      const styles = BRANCH_STYLES[branch];
      const isRoot = d.data.data.isTreeRoot;
      const deceased = d.data.data.isDeceased;
      const name = d.data.name;
      const nw = nodeWidth(name, isRoot);
      const nh = isRoot ? 76 : deceased ? 46 : 34;
      const canCollapse = Boolean(filteredRoot && findNode(filteredRoot, d.data.id)?.children?.length);

      if (isRoot) {
        gNode
          .append("circle")
          .attr("r", 82)
          .attr("fill", THEME.navy)
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 3.5)
          .attr("filter", "url(#node-shadow)");
        gNode
          .append("circle")
          .attr("r", 88)
          .attr("fill", "none")
          .attr("stroke", THEME.gold)
          .attr("stroke-width", 1)
          .attr("opacity", 0.45);
      }

      const fo = gNode
        .append("foreignObject")
        .attr("x", -nw / 2)
        .attr("y", isRoot ? -38 : -nh / 2)
        .attr("width", nw)
        .attr("height", isRoot ? 76 : nh)
        .style("overflow", "visible")
        .style("cursor", "pointer")
        .on("click", (event) => {
          event.stopPropagation();
          onSelect(d.data.id);
        });

      const border = deceased
        ? `2px dashed #6b7280`
        : `${highlightId === d.data.id ? 2.5 : 1.8}px solid ${isRoot ? THEME.gold : styles.stroke}`;
      const bg = deceased ? "#eceae6" : isRoot ? THEME.navy : styles.fill;
      const color = isRoot ? "#fff" : deceased ? "#4b5563" : styles.text;
      const fs = isRoot ? 15 : isCompact ? 12 : 13.5;

      fo.append("xhtml:div")
        .style("width", "100%")
        .style("height", "100%")
        .style("display", "flex")
        .style("flex-direction", "column")
        .style("align-items", "center")
        .style("justify-content", "center")
        .style("font-family", FONT)
        .style("box-sizing", "border-box")
        .style("border-radius", isRoot ? "9999px" : "14px")
        .style("border", isRoot ? "none" : border)
        .style("background", isRoot ? "transparent" : bg)
        .style("box-shadow", isRoot ? "none" : "0 2px 8px rgba(20,36,61,0.12)")
        .style("padding", isRoot ? "0 8px" : "2px 8px")
        .style("text-align", "center")
        .style("line-height", "1.25")
        .style("user-select", "none")
        .html(`
          <div style="font-size:${fs}px;font-weight:700;color:${color};white-space:nowrap;">${escapeHtml(name)}</div>
          ${deceased && !isRoot ? `<div style="font-size:9px;color:#6b7280;margin-top:2px;">رحمه الله</div>` : ""}
        `);

      if (canCollapse) {
        const bx = nw / 2 + 12;
        const expanded = !collapsed.has(d.data.id);
        const btn = gNode
          .append("g")
          .attr("data-collapse-btn", "true")
          .attr("transform", `translate(${bx},0)`)
          .style("cursor", "pointer")
          .on("click", (event) => {
            event.stopPropagation();
            onToggleCollapse(d.data.id);
          });
        btn.append("circle").attr("r", 10).attr("fill", "#fff").attr("stroke", styles.stroke).attr("stroke-width", 1.5);
        btn
          .append("text")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("font-size", 14)
          .attr("font-weight", 700)
          .attr("fill", styles.stroke)
          .text(expanded ? "−" : "+");
      }

      const p: TreePerson = d.data.data;
      if (!isRoot && showMalePhotos && p.gender === "MALE" && p.photoUrl && p.showPhotoPublic) {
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
  }, [
    branchMap,
    collapsed,
    displayRoot,
    filteredRoot,
    highlightId,
    onSelect,
    onToggleCollapse,
    showMalePhotos,
    size,
  ]);

  useEffect(() => {
    draw();
    const t1 = window.setTimeout(() => fitView(), 200);
    const t2 = window.setTimeout(() => fitView(), 750);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [draw, fitView]);

  if (!displayRoot) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-center text-gray-500">لا توجد نتائج للبحث.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-transparent">
      <svg ref={svgRef} className="h-full w-full touch-none" aria-label="شجرة العائلة" />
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

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}