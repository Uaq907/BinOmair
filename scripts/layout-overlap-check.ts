import type { D3TreeNode } from "../src/lib/tree";
import { applyCollapsed, computeBranchMap, maxDepth } from "../src/lib/tree-ui";
import { computeLayout } from "../src/lib/tree-layout-styles";
import { countCartesianOverlapPairs, countPolarOverlapPairs } from "../src/lib/layout-overlap";

async function main() {
  const base =
    process.env.TREE_QA_BASE?.replace(/\/$/, "") ??
    "https://binomair-production.up.railway.app";
  const res = await fetch(`${base}/api/tree`);
  const { root } = (await res.json()) as { root: D3TreeNode };
  const collapsed = new Set<string>();
  const display = applyCollapsed(root, collapsed);
  const depthMax = maxDepth(display);
  const branchMap = computeBranchMap(display);
  const ctx = { filteredRoot: display, collapsed };
  const vp = { w: 1440, h: 780 };
  const gap = 168;

  for (const style of ["cartesian", "classic", "radial"] as const) {
    const layout = computeLayout(style, display, gap, depthMax, ctx, branchMap, vp);
    const overlaps =
      style === "radial"
        ? countPolarOverlapPairs(layout.rootNode, ctx)
        : (() => {
            const pos = new Map<string, { x: number; y: number }>();
            layout.rootNode.each((n) => {
              const pt = n as { x: number; y: number; data: { id: string } };
              pos.set(pt.data.id, { x: pt.x, y: pt.y });
            });
            return countCartesianOverlapPairs(display, pos, ctx, branchMap);
          })();
    console.log(style, { overlaps });
  }
}

main();