import type { D3TreeNode } from "../src/lib/tree";
import { applyCollapsed, computeBranchMap, maxDepth } from "../src/lib/tree-ui";
import { layoutOrnateCartesian } from "../src/lib/ornate-cartesian-layout";
import { boundsFromCartesian } from "../src/lib/layout-bounds";
import { resolveLayoutCollisions } from "../src/lib/layout-collision";
import { compressLayoutToMaxExtent } from "../src/lib/layout-canvas-spread";
import { applyViewportLayoutPass } from "../src/lib/layout-overlap";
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
  const ctx = { filteredRoot: display, collapsed };
  const levelGap = 140;

  const pos = layoutOrnateCartesian(display, levelGap, 0, ctx, branchMap);
  console.log("ornate", boundsFromCartesian(display, pos, 44));
  let far = 0;
  let maxAbs = 0;
  for (const p of pos.values()) {
    const m = Math.max(Math.abs(p.x), Math.abs(p.y));
    if (m > 10_000) far++;
    maxAbs = Math.max(maxAbs, m);
  }
  console.log({ posCount: pos.size, far, maxAbs });

  resolveLayoutCollisions(display, pos, ctx, branchMap);
  console.log("after collision", boundsFromCartesian(display, pos, 44));

  applyViewportLayoutPass("cartesian", display, pos, display.id, vp, ctx, branchMap);
  console.log("after finalize pass", boundsFromCartesian(display, pos, 44));

  const full = computeLayout(
    "cartesian",
    display,
    levelGap,
    depthMax,
    ctx,
    branchMap,
    vp,
  );
  const fit = computeFitTransform(full.layoutBounds, vp, vp.w / 2, vp.h / 2, true);
  console.log("computeLayout fit", fit, full.layoutBounds);
  console.log("depthMax", depthMax);
}

main();