import * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { nodeWidth, tierForDepth } from "@/lib/tree-node-size";
import {
  applyCartesianToHierarchy,
  layoutExtent,
  layoutOrnateCartesian,
  type CartesianPoint,
} from "@/lib/ornate-cartesian-layout";
import {
  layoutOrnateThreeBranches,
  ornateLayoutMaxRadius,
} from "@/lib/ornate-tree-layout";
import {
  boundsFromCartesian,
  boundsFromPolar,
  type LayoutBounds,
} from "@/lib/layout-bounds";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import type { BranchKey } from "@/lib/branch-colors";
import { resolveLayoutCollisions } from "@/lib/layout-collision";
import {
  compressLayoutToMaxExtent,
  layoutSpanCap,
  scaleLayoutToViewport,
  spreadDescendantsFromCenter,
  spreadFactorsForViewport,
  type ViewportSpread,
} from "@/lib/layout-canvas-spread";

export const TREE_LAYOUT_OPTIONS = [
  {
    value: "cartesian",
    label: "شجرة أفقية (افتراضي للإدارة)",
    description: "ثلاث فروع — محمد، علي، خليفة — مناسبة للإضافة والتعديل.",
  },
  {
    value: "classic",
    label: "شجرة عمودية (عرض عام وطباعة)",
    description: "من الأعلى للأسفل — واضحة للتنزيل والطباعة.",
  },
  {
    value: "radial",
    label: "شجرة دائرية (كحلي وذهبي)",
    description: "التوزيع الدائري حول الجذر مع الهوية البصرية الحالية.",
  },
] as const;

export type TreeLayoutStyle = (typeof TREE_LAYOUT_OPTIONS)[number]["value"];

export function parseTreeLayoutStyle(raw: string | null | undefined): TreeLayoutStyle {
  if (raw === "radial" || raw === "classic" || raw === "cartesian") return raw;
  return "cartesian";
}

export type LayoutMode = "cartesian" | "radial";

export function layoutClassicVertical(
  treeRoot: D3TreeNode,
  levelGap: number,
): Map<string, CartesianPoint> {
  const hierarchy = d3.hierarchy(treeRoot, (d) => d.children);
  const tree = d3
    .tree<D3TreeNode>()
    .nodeSize([38, levelGap])
    .separation((a, b) => {
      const ta = tierForDepth(a.depth, Boolean(a.data.data.isTreeRoot));
      const tb = tierForDepth(b.depth, Boolean(b.data.data.isTreeRoot));
      const wa = nodeWidth(a.data.name, false, ta);
      const wb = nodeWidth(b.data.name, false, tb);
      return (wa + wb) / 2 / 18 + 0.45;
    });

  tree(hierarchy);
  const out = new Map<string, CartesianPoint>();
  hierarchy.each((n) => {
    const pt = n as d3.HierarchyPointNode<D3TreeNode>;
    out.set(n.data.id, { x: pt.x, y: pt.y });
  });
  return out;
}

export function polarToScreen(x: number, y: number): { x: number; y: number } {
  const deg = (x * 180) / Math.PI - 90;
  const rad = (deg * Math.PI) / 180;
  return { x: y * Math.cos(rad), y: y * Math.sin(rad) };
}

export function computeLayout(
  style: TreeLayoutStyle,
  displayRoot: D3TreeNode,
  levelGap: number,
  depthMax: number,
  layoutCtx?: LayoutMeasureContext,
  branchMap?: Map<string, BranchKey>,
  viewportSpread?: ViewportSpread | null,
): {
  mode: LayoutMode;
  hierarchy: d3.HierarchyNode<D3TreeNode>;
  rootNode: d3.HierarchyPointNode<D3TreeNode>;
  extent: number;
  bounds: LayoutBounds;
  layoutBounds: LayoutBounds;
} {
  const hierarchy = d3.hierarchy(displayRoot, (d) => d.children);

  if (style === "radial") {
    const rootNode = layoutOrnateThreeBranches(hierarchy, levelGap);
    return {
      mode: "radial",
      hierarchy,
      rootNode,
      extent: ornateLayoutMaxRadius(depthMax, levelGap),
      bounds: boundsFromPolar(rootNode),
      layoutBounds: boundsFromPolar(rootNode),
    };
  }

  const positions =
    style === "classic"
      ? layoutClassicVertical(displayRoot, levelGap)
      : layoutOrnateCartesian(displayRoot, levelGap, 0, layoutCtx, branchMap);

  if ((style === "cartesian" || style === "classic") && branchMap) {
    if (style === "classic" && !viewportSpread) {
      resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap);
    }
    if (viewportSpread) {
      if (style === "cartesian") {
        const factors = spreadFactorsForViewport(displayRoot, positions, viewportSpread);
        spreadDescendantsFromCenter(displayRoot, positions, displayRoot.id, branchMap, factors);
      }
      scaleLayoutToViewport(displayRoot, positions, displayRoot.id, viewportSpread);
      resolveLayoutCollisions(displayRoot, positions, layoutCtx, branchMap, {
        maxIter: style === "cartesian" ? 22 : 30,
        maxShift: 72,
      });
      compressLayoutToMaxExtent(displayRoot, positions, layoutSpanCap(viewportSpread));
    }
  }

  const rootNode = applyCartesianToHierarchy(hierarchy, positions);
  const layoutBounds = boundsFromCartesian(displayRoot, positions, 44);
  return {
    mode: "cartesian",
    hierarchy,
    rootNode,
    extent: layoutExtent(positions),
    bounds: layoutBounds,
    layoutBounds,
  };
}