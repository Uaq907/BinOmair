import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";
import type * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { ROOT_HUB_RADIUS } from "@/lib/layout-hub-stem";

type Point = { x: number; y: number };

function mainBranchAnchors(
  descendants: d3.HierarchyPointNode<D3TreeNode>[],
): Partial<Record<Exclude<BranchKey, "center">, Point>> {
  const best = new Map<Exclude<BranchKey, "center">, { pt: Point; depth: number }>();
  for (const n of descendants) {
    const key = branchForFirstName(n.data.data.firstName);
    if (key !== "mohammed" && key !== "ali" && key !== "khalifa") continue;
    const cur = best.get(key);
    if (!cur || n.depth < cur.depth) best.set(key, { pt: { x: n.x, y: n.y }, depth: n.depth });
  }
  const out: Partial<Record<Exclude<BranchKey, "center">, Point>> = {};
  for (const [k, v] of best) out[k] = v.pt;
  return out;
}

/** جذع ذهبي مركزي — محمد للأعلى، علي/خليفة للجانبين (مخطط الملصق) */
export function appendPosterHubTrunk(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  rootNode: d3.HierarchyPointNode<D3TreeNode>,
): void {
  const hubs = mainBranchAnchors(rootNode.descendants());
  const mo = hubs.mohammed;
  if (!mo) return;

  const trunk = g.append("g").attr("aria-hidden", "true").attr("data-poster-trunk", "true");
  const hubBottom = ROOT_HUB_RADIUS + 4;
  const stemTop = mo.y - 28;

  const mainPath = `M0,${hubBottom} V${stemTop}`;
  trunk
    .append("path")
    .attr("d", mainPath)
    .attr("fill", "none")
    .attr("stroke", "#5c4510")
    .attr("stroke-width", 8)
    .attr("stroke-linecap", "round")
    .attr("opacity", 0.45);
  trunk
    .append("path")
    .attr("d", mainPath)
    .attr("fill", "none")
    .attr("stroke", "url(#gold-pipe)")
    .attr("stroke-width", 6.5)
    .attr("stroke-linecap", "round");

  trunk
    .append("circle")
    .attr("cx", 0)
    .attr("cy", (hubBottom + stemTop) / 2)
    .attr("r", 6)
    .attr("fill", "#d4af37")
    .attr("stroke", "#fff8e8")
    .attr("stroke-width", 1);

  const splitY = mo.y + 18;
  trunk
    .append("path")
    .attr("d", `M0,${stemTop} V${splitY}`)
    .attr("fill", "none")
    .attr("stroke", "url(#gold-pipe)")
    .attr("stroke-width", 5)
    .attr("stroke-linecap", "round");

  for (const key of ["ali", "khalifa"] as const) {
    const pt = hubs[key];
    if (!pt) continue;
    const shoulderX = pt.x * 0.22;
    trunk
      .append("path")
      .attr("d", `M0,${splitY} H${shoulderX} V${pt.y - 18} H${pt.x} V${pt.y}`)
      .attr("fill", "none")
      .attr("stroke", "url(#gold-pipe)")
      .attr("stroke-width", 4.2)
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round");
  }
}