import type * as d3h from "d3";
import type { D3TreeNode } from "@/lib/tree";
import { branchForFirstName, type BranchKey } from "@/lib/branch-colors";
import { nodeHeight, nodeWidth, tierForDepth } from "@/lib/tree-node-size";
import { layoutBranchPosterTiers } from "@/lib/poster-tier-layout";
import type { LayoutMeasureContext } from "@/lib/layout-node-metrics";
import { allocateMainBranchSectors } from "@/lib/branch-allocation";
import { mainBranchStemLength } from "@/lib/layout-hub-stem";
import { repackCartesianSiblingLayers } from "@/lib/layout-repack-siblings";

export type CartesianPoint = { x: number; y: number };

type Axis = {
  dx: number;
  dy: number;
};

const BRANCH_AXIS: Record<Exclude<BranchKey, "center">, Axis> = {
  mohammed: { dx: 0, dy: -1 },
  ali: { dx: -1, dy: 0 },
  khalifa: { dx: 1, dy: 0 },
};

function tierOf(node: D3TreeNode, depth: number) {
  return tierForDepth(depth, Boolean(node.data.isTreeRoot));
}

function collectIds(node: D3TreeNode, acc: string[] = []) {
  acc.push(node.id);
  for (const c of node.children ?? []) collectIds(c, acc);
  return acc;
}

function shiftSubtree(root: D3TreeNode, dx: number, dy: number, pos: Map<string, CartesianPoint>) {
  for (const id of collectIds(root)) {
    const p = pos.get(id);
    if (p) pos.set(id, { x: p.x + dx, y: p.y + dy });
  }
}

function subtreeBBox(node: D3TreeNode, pos: Map<string, CartesianPoint>, pad = 20) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const walk = (n: D3TreeNode, depth: number) => {
    const p = pos.get(n.id);
    if (p) {
      const tier = tierOf(n, depth);
      const isMain = depth === 1;
      const w = nodeWidth(n.name, false, tier);
      const h = nodeHeight(false, isMain, n.data.isDeceased);
      minX = Math.min(minX, p.x - w / 2);
      maxX = Math.max(maxX, p.x + w / 2);
      minY = Math.min(minY, p.y - h / 2);
      maxY = Math.max(maxY, p.y + h / 2);
    }
    for (const c of n.children ?? []) walk(c, depth + 1);
  };
  walk(node, 1);
  if (!Number.isFinite(minX)) return null;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

/**
 * @deprecated للعرض الأفقي استخدم layoutPosterHorizontal — يبقى لأدوات التصدير القديمة فقط.
 * توزيع هندسي ثلاثي الفروع — طبقات ملصق (محمد أفقي، علي/خليفة عمودي)
 */
export function layoutOrnateCartesian(
  treeRoot: D3TreeNode,
  levelGap: number,
  _siblingGap: number,
  ctx?: LayoutMeasureContext,
  branchMap?: Map<string, BranchKey>,
): Map<string, CartesianPoint> {
  const out = new Map<string, CartesianPoint>();
  out.set(treeRoot.id, { x: 0, y: 0 });

  const mains = treeRoot.children ?? [];
  const branchOrder: Exclude<BranchKey, "center">[] = ["mohammed", "ali", "khalifa"];
  const branchMains: { node: D3TreeNode; branch: Exclude<BranchKey, "center"> }[] = [];

  const rootMohammed =
    mains.length === 1 && mains[0].data.firstName === "محمد" ? mains[0] : null;

  if (rootMohammed) {
    const stemMo = mainBranchStemLength(rootMohammed, "mohammed", ctx);
    const moAnchor = { x: 0, y: -stemMo };
    out.set(rootMohammed.id, { ...moAnchor });
    branchMains.push({ node: rootMohammed, branch: "mohammed" });

    /** فرع محمد بالكامل (باقي الأبناء والأجيال للأعلى) */
    layoutBranchPosterTiers(rootMohammed, "mohammed", moAnchor, levelGap, out, ctx);

    const pick = (name: string) => rootMohammed.children?.find((c) => c.data.firstName === name);
    const ali = pick("علي");
    const khalifa = pick("خليفة");
    const branchDrop = Math.round(levelGap * 0.72);
    if (ali) {
      const stemAli = mainBranchStemLength(ali, "ali", ctx);
      const aliAnchor = { x: moAnchor.x - stemAli, y: moAnchor.y + branchDrop };
      out.set(ali.id, aliAnchor);
      branchMains.push({ node: ali, branch: "ali" });
      layoutBranchPosterTiers(ali, "ali", aliAnchor, levelGap, out, ctx);
    }
    if (khalifa) {
      const stemKh = mainBranchStemLength(khalifa, "khalifa", ctx);
      const khAnchor = { x: moAnchor.x + stemKh, y: moAnchor.y + branchDrop };
      out.set(khalifa.id, khAnchor);
      branchMains.push({ node: khalifa, branch: "khalifa" });
      layoutBranchPosterTiers(khalifa, "khalifa", khAnchor, levelGap, out, ctx);
    }
  } else {
    for (let i = 0; i < mains.length; i++) {
      const main = mains[i];
      const guessed = branchForFirstName(main.data.firstName);
      const branch: Exclude<BranchKey, "center"> =
        guessed === "mohammed" || guessed === "ali" || guessed === "khalifa"
          ? guessed
          : branchOrder[Math.min(i, branchOrder.length - 1)];
      const axis = BRANCH_AXIS[branch];
      const stem = mainBranchStemLength(main, branch, ctx);
      const anchor = { x: axis.dx * stem, y: axis.dy * stem };
      branchMains.push({ node: main, branch });
      layoutBranchPosterTiers(main, branch, anchor, levelGap, out, ctx);
    }
  }

  allocateMainBranchSectors(treeRoot, branchMains, out);

  if (branchMap) {
    repackCartesianSiblingLayers(treeRoot, out, branchMap, ctx);
  }

  if (branchMains.length > 1) {
    for (let pass = 0; pass < 6; pass++) {
      const boxes = branchMains.map((b) => ({
        ...b,
        box: subtreeBBox(b.node, out, 36),
      }));
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (!a.box || !b.box) continue;
          const ox = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
          const oy = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
          if (ox <= 0 || oy <= 0) continue;
          const push = Math.max(ox, oy) / 2 + 22 + pass * 3;
          const shiftA = (branch: Exclude<BranchKey, "center">) => {
            if (branch === "ali") return { sx: -push, sy: 0 };
            if (branch === "khalifa") return { sx: push, sy: 0 };
            return { sx: 0, sy: -push };
          };
          const sa = shiftA(a.branch);
          const sb = shiftA(b.branch);
          shiftSubtree(a.node, sa.sx, sa.sy, out);
          shiftSubtree(b.node, sb.sx, sb.sy, out);
        }
      }
    }
  }

  return out;
}

export function applyCartesianToHierarchy(
  hierarchy: d3h.HierarchyNode<D3TreeNode>,
  positions: Map<string, CartesianPoint>,
): d3h.HierarchyPointNode<D3TreeNode> {
  const root = hierarchy as d3h.HierarchyPointNode<D3TreeNode>;
  root.each((n) => {
    const p = positions.get(n.data.id);
    const pt = n as d3h.HierarchyPointNode<D3TreeNode>;
    if (p) {
      pt.x = p.x;
      pt.y = p.y;
    }
  });
  return root;
}

export function layoutExtent(positions: Map<string, CartesianPoint>) {
  let maxR = 140;
  for (const p of positions.values()) {
    maxR = Math.max(maxR, Math.hypot(p.x, p.y) + 100);
  }
  return maxR;
}

export function branchAxisFor(id: string, branchMap: Map<string, BranchKey>) {
  const key = branchMap.get(id) ?? "mohammed";
  if (key === "center" || key === "mohammed") return { ...BRANCH_AXIS.mohammed, perpX: 1, perpY: 0 };
  if (key === "ali") return { ...BRANCH_AXIS.ali, perpX: 0, perpY: 1 };
  return { ...BRANCH_AXIS.khalifa, perpX: 0, perpY: 1 };
}