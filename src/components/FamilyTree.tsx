"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { D3TreeNode, TreePerson } from "@/lib/tree";
import { filterTreeBySearch } from "@/lib/tree";

type Props = {
  root: D3TreeNode;
  showMalePhotos: boolean;
  onSelect: (id: string) => void;
  highlightId?: string | null;
  searchQuery?: string;
};

export default function FamilyTree({
  root,
  showMalePhotos,
  onSelect,
  highlightId,
  searchQuery = "",
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

  const filteredRoot = useMemo(
    () => filterTreeBySearch(root, searchQuery),
    [root, searchQuery],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr) setSize({ w: cr.width, h: Math.max(500, cr.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(() => {
    if (!svgRef.current || !filteredRoot) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = size.w;
    const height = size.h;
    const radius = Math.min(width, height) / 2 - 80;

    const hierarchy = d3.hierarchy(filteredRoot, (d) => d.children);
    const tree = d3
      .tree<D3TreeNode>()
      .size([2 * Math.PI, radius])
      .separation((a, b) => (a.parent === b.parent ? 1 : 1.4) / Math.max(a.depth, 1));

    tree(hierarchy);
    const rootNode = hierarchy as d3.HierarchyPointNode<D3TreeNode>;

    const g = svg
      .attr("viewBox", `${-width / 2} ${-height / 2} ${width} ${height}`)
      .append("g");

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform.toString());
      });

    svg.call(zoom as never);
    svg.call(zoom.transform as never, d3.zoomIdentity);

    const link = g
      .append("g")
      .attr("fill", "none")
      .attr("stroke", "#dc2626")
      .attr("stroke-width", 1.2)
      .selectAll("path")
      .data(rootNode.links())
      .join("path")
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

    link.attr("opacity", 0.85);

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
      )
      .style("cursor", "pointer")
      .on("click", (_, d) => {
        if (d.data.id !== "__virtual_root__") onSelect(d.data.id);
      });

    node
      .append("ellipse")
      .attr("rx", (d) => (d.data.data.isTreeRoot ? 72 : 48))
      .attr("ry", (d) => (d.data.data.isTreeRoot ? 28 : 20))
      .attr("fill", (d) => {
        if (d.data.data.isTreeRoot) return "#2563eb";
        if (d.data.data.isDeceased) return "#e5e7eb";
        return "#fce7d6";
      })
      .attr("stroke", (d) =>
        d.data.id === highlightId ? "#f59e0b" : d.data.data.isDeceased ? "#9ca3af" : "#dc2626",
      )
      .attr("stroke-width", (d) => (d.data.id === highlightId ? 2.5 : 1));

    node
      .append("text")
      .attr("dy", "0.32em")
      .attr("x", (d) => (d.x < Math.PI === !d.children ? 8 : -8))
      .attr("text-anchor", (d) => (d.x < Math.PI === !d.children ? "start" : "end"))
      .attr("transform", (d) => (d.x >= Math.PI ? "rotate(180)" : null))
      .text((d) => d.data.name)
      .attr("fill", (d) => (d.data.data.isTreeRoot ? "#fff" : "#111"))
      .attr("font-size", (d) => (d.data.data.isTreeRoot ? 14 : 11))
      .attr("font-family", "Tahoma, Arial, sans-serif");

    node.each(function (d) {
      const p: TreePerson = d.data.data;
      if (!showMalePhotos || p.gender !== "MALE" || !p.photoUrl || !p.showPhotoPublic) return;
      const gNode = d3.select(this);
      gNode
        .append("image")
        .attr("href", p.photoUrl)
        .attr("x", -12)
        .attr("y", -34)
        .attr("width", 24)
        .attr("height", 24)
        .attr("clip-path", "circle(12px at 12px 12px)");
    });
  }, [filteredRoot, highlightId, onSelect, showMalePhotos, size]);

  useEffect(() => {
    draw();
  }, [draw]);

  if (!filteredRoot) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-center text-gray-500">لا توجد نتائج للبحث.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full min-h-[500px] w-full overflow-hidden rounded-xl border bg-[#faf8f5]">
      <svg ref={svgRef} className="h-full w-full touch-none" />
    </div>
  );
}