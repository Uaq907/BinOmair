import type { D3TreeNode } from "../src/lib/tree";
import { applyCollapsed, buildDefaultCollapsedSet, maxDepth } from "../src/lib/tree-ui";
import { computeLayout } from "../src/lib/tree-layout-styles";
import { computeFitTransform } from "../src/lib/tree-auto-view";

async function main() {
  const res = await fetch("https://binomair-production.up.railway.app/api/tree");
  const { root } = (await res.json()) as { root: D3TreeNode };
  const collapsed = buildDefaultCollapsedSet(root, 3);
  const display = applyCollapsed(root, collapsed);
  const depthMax = maxDepth(display);
  const { bounds, layoutBounds, extent } = computeLayout("cartesian", display, 140, depthMax);
  const fit = computeFitTransform(bounds, { w: 1440, h: 620 }, 720, 310);
  console.log({ fitBounds: bounds, layoutBounds, extent, depthMax, collapsed: collapsed.size, fit });
}

main();