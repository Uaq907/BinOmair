import type { D3TreeNode } from "../src/lib/tree";
import { applyCollapsed, computeBranchMap, maxDepth } from "../src/lib/tree-ui";
import { computeLayout } from "../src/lib/tree-layout-styles";
import { computeFitTransform } from "../src/lib/tree-auto-view";

async function main() {
  const res = await fetch("https://binomair-production.up.railway.app/api/tree");
  const { root } = (await res.json()) as { root: D3TreeNode };
  const collapsed = new Set<string>();
  const display = applyCollapsed(root, collapsed);
  const depthMax = maxDepth(display);
  const vp = { w: 1440, h: 780 };
  const branchMap = computeBranchMap(display);
  const { bounds, layoutBounds, extent } = computeLayout(
    "cartesian",
    display,
    140,
    depthMax,
    { filteredRoot: display, collapsed },
    branchMap,
    vp,
  );
  const fit = computeFitTransform(layoutBounds, vp, vp.w / 2, vp.h / 2, true);
  console.log({ fitBounds: bounds, layoutBounds, extent, depthMax, collapsed: collapsed.size, fit });
}

main();