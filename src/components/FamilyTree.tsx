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
import { BRANCH_STYLES, type BranchKey } from "@/lib/branch-colors";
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
  const zoomLayerRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(
    null,
  );
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [size, setSize] = useState({ w: 1200, h: 800 });

  const filteredRoot = useMemo(
    () => filterTreeBySearch(root, searchQuery),
    [root, searchQuery],
  );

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
    const bounds = (g.node() as SVGGElement).getBBox();
    const fullWidth = size.w;
    const fullHeight = size.h;
    const midX = bounds.x + bounds.width / 2;
    const midY = bounds.y + bounds.height / 2;
    const scale = Math.min(
      0.9 / Math.max(bounds.width / fullWidth, bounds.height / fullHeight),
      4,
    );
    const transform = d3.zoomIdentity
      .translate(-midX * scale, -midY * scale)
      .scale(scale);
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
    const levelGap = Math.max(108, Math.min(210, 92 + siblingMax * 5));
    const isCompact = width < 640;
    const depthMax = maxDepth(displayRoot);
    const radius = Math.max(depthMax * levelGap + 80, Math.min(width, height) / 2 - 24);

    const hierarchy = d3.hierarchy(displayRoot, (d) => d.children);
    const tree = d3
      .tree<D3TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => {
        const sibs = a.parent?.children?.length ?? 1;
        const sameParent = a.parent === b.parent;
        const spread = sameParent ? 1.2 + sibs * 0.14 : 2.1;
        return (spread / Math.max(a.depth, 1)) * (isCompact ? 1.65 : 1.45);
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
    const shadow = defs.append("filter").attr("id", "node-shadow").attr("height", "150%");
    shadow.append("feDropShadow").attr("dx", 0).attr("dy", 2).attr("stdDeviation", 2).attr("flood-opacity", 0.25);

    const grad = defs
      .append("radialGradient")
      .attr("id", "tree-bg-glow")
      .attr("cx", "50%")
      .attr("cy", "50%")
      .attr("r", "50%");
    grad.append("stop").attr("offset", "0%").attr("stop-color", "#fdfbf7");
    grad.append("stop").attr("offset", "100%").attr("stop-color", "#ebe4d8");

    svg
      .insert("rect", ":first-child")
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "url(#tree-bg-glow)");

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.12, 6])
      .filter((event) => {
        if (event.type === "wheel") return true;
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

    svg.call(zoom.transform as never, d3.zoomIdentity.scale(0.88));

    const linkColor = (d: d3.HierarchyPointLink<D3TreeNode>) => {
      const targetBranch: BranchKey = branchMap.get(d.target.data.id) ?? "center";
      return BRANCH_STYLES[targetBranch].link;
    };

    g.append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(rootNode.links())
      .join("path")
      .attr("stroke", (d) => linkColor(d))
      .attr("stroke-width", (d) => (d.target.depth === 0 ? 0 : d.target.depth === 1 ? 2.4 : 1.4))
      .attr("stroke-opacity", 0.72)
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
      .attr(
        "transform",
        (d) => `
        rotate(${(d.x * 180) / Math.PI - 90})
        translate(${d.y},0)
      `,
      );

    const styleFor = (id: string, p: TreePerson): BranchKey =>
      branchMap.get(id) ?? (p.isTreeRoot ? "center" : "mohammed");

    node.each(function (d) {
      const gNode = d3.select(this);
      const branch = styleFor(d.data.id, d.data.data);
      const styles = BRANCH_STYLES[branch];
      const isRoot = d.data.data.isTreeRoot;
      const canCollapse = Boolean(
        filteredRoot && findNode(filteredRoot, d.data.id)?.children?.length,
      );

      const scale = isCompact ? 0.88 : 1;
      const rx = (isRoot ? 92 : d.data.data.gender === "FEMALE" ? 56 : 62) * scale;
      const ry = (isRoot ? 34 : 24) * scale;
      const fontRoot = (isRoot ? 18 : 14) * (isCompact ? 0.92 : 1);

      if (isRoot) {
        gNode
          .append("circle")
          .attr("r", 78)
          .attr("filter", "url(#node-shadow)")
          .attr("fill", styles.fill)
          .attr("stroke", "#c9a227")
          .attr("stroke-width", 3)
          .style("cursor", "pointer")
          .on("click", (event) => {
            event.stopPropagation();
            if (d.data.id !== "__virtual_root__") onSelect(d.data.id);
          });
      } else {
        gNode
          .append("rect")
          .attr("x", -rx)
          .attr("y", -ry)
          .attr("width", rx * 2)
          .attr("height", ry * 2)
          .attr("rx", 12)
          .attr("filter", "url(#node-shadow)")
          .attr("fill", d.data.data.isDeceased ? "#e8e6e3" : styles.fill)
          .attr("stroke", d.data.data.isDeceased ? "#6b7280" : styles.stroke)
          .attr("stroke-width", d.data.id === highlightId ? 3 : 1.6)
          .attr("stroke-dasharray", d.data.data.isDeceased ? "5 3" : null)
          .style("cursor", "pointer")
          .on("click", (event) => {
            event.stopPropagation();
            onSelect(d.data.id);
          });
      }

      if (d.data.data.isDeceased) {
        gNode
          .append("text")
          .attr("x", rx - 4)
          .attr("y", -ry + 6)
          .attr("text-anchor", "end")
          .attr("font-size", 11)
          .attr("fill", "#6b7280")
          .text("†");
      }

      gNode
        .append("text")
        .attr("dy", "0.35em")
        .attr("x", d.x < Math.PI === !d.children ? 10 : -10)
        .attr("text-anchor", d.x < Math.PI === !d.children ? "start" : "end")
        .attr("transform", d.x >= Math.PI ? `rotate(180)` : null)
        .attr("font-size", fontRoot)
        .attr("font-weight", isRoot ? 700 : 600)
        .attr("font-family", FONT)
        .attr("fill", d.data.data.isDeceased ? "#4b5563" : styles.text)
        .attr("stroke", "#ffffff")
        .attr("stroke-width", 3)
        .style("paint-order", "stroke")
        .style("pointer-events", "none")
        .text(d.data.name);

      if (canCollapse) {
        const expanded = !collapsed.has(d.data.id);
        const bx = (d.x < Math.PI === !d.children ? -rx - 14 : rx + 6);
        const btn = gNode
          .append("g")
          .attr("data-collapse-btn", "true")
          .attr("transform", `translate(${bx},0)`)
          .style("cursor", "pointer")
          .on("click", (event) => {
            event.stopPropagation();
            onToggleCollapse(d.data.id);
          });

        btn
          .append("circle")
          .attr("r", 9)
          .attr("fill", "#fff")
          .attr("stroke", styles.stroke)
          .attr("stroke-width", 1.2);
        btn
          .append("text")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .attr("font-size", 13)
          .attr("font-weight", 700)
          .attr("fill", styles.stroke)
          .text(expanded ? "−" : "+");
      }

      const p: TreePerson = d.data.data;
      if (showMalePhotos && p.gender === "MALE" && p.photoUrl && p.showPhotoPublic) {
        gNode
          .append("image")
          .attr("href", p.photoUrl)
          .attr("x", -14)
          .attr("y", -ry - 22)
          .attr("width", 28)
          .attr("height", 28)
          .attr("clip-path", "circle(14px at 14px 14px)");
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
    const t = window.setTimeout(() => fitView(), 120);
    return () => window.clearTimeout(t);
  }, [draw, fitView]);

  if (!displayRoot) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-center text-gray-500">لا توجد نتائج للبحث.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#ebe4d8]">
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