import type { D3TreeNode } from "@/lib/tree";
import type { BranchKey } from "@/lib/branch-colors";
import { nodeHeight, nodeWidth } from "@/lib/tree-node-size";
import type { CartesianPoint } from "@/lib/ornate-cartesian-layout";

const SIBLING_GAP = 26;
const TIER_STEP = 1.06;

type Direction = "up" | "left" | "right";

function branchDirection(branch: Exclude<BranchKey, "center">): Direction {
  if (branch === "mohammed") return "up";
  if (branch === "ali") return "left";
  return "right";
}

function measureNode(node: D3TreeNode, depthInBranch: number) {
  const isMain = depthInBranch === 0;
  const tier = isMain ? "main" : "normal";
  return {
    w: nodeWidth(node.name, false, tier),
    h: nodeHeight(false, isMain, node.data.isDeceased),
  };
}

function parentMap(root: D3TreeNode): Map<string, string> {
  const map = new Map<string, string>();
  const walk = (n: D3TreeNode, parentId: string | null) => {
    if (parentId) map.set(n.id, parentId);
    for (const c of n.children ?? []) walk(c, n.id);
  };
  walk(root, null);
  return map;
}

function nodesAtDepth(root: D3TreeNode, depth: number): D3TreeNode[] {
  const out: D3TreeNode[] = [];
  const walk = (n: D3TreeNode, d: number) => {
    if (d === depth) {
      out.push(n);
      return;
    }
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return out;
}

function maxDepthUnder(root: D3TreeNode): number {
  let max = 0;
  const walk = (n: D3TreeNode, d: number) => {
    max = Math.max(max, d);
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);
  return max;
}

function groupByParent(nodes: D3TreeNode[], parents: Map<string, string>, fallback: string) {
  const groups = new Map<string, D3TreeNode[]>();
  for (const n of nodes) {
    const pid = parents.get(n.id) ?? fallback;
    const list = groups.get(pid) ?? [];
    list.push(n);
    groups.set(pid, list);
  }
  return groups;
}

function placeRowCentered(
  nodes: D3TreeNode[],
  depthInBranch: number,
  cx: number,
  y: number,
  out: Map<string, CartesianPoint>,
) {
  const sizes = nodes.map((n) => measureNode(n, depthInBranch));
  const totalW = sizes.reduce((sum, s, i) => sum + s.w + (i > 0 ? SIBLING_GAP : 0), 0);
  let x = cx - totalW / 2;
  for (let i = 0; i < nodes.length; i++) {
    x += sizes[i].w / 2;
    out.set(nodes[i].id, { x, y });
    x += sizes[i].w / 2 + SIBLING_GAP;
  }
}

function placeColumnCentered(
  nodes: D3TreeNode[],
  depthInBranch: number,
  x: number,
  cy: number,
  out: Map<string, CartesianPoint>,
) {
  const sizes = nodes.map((n) => measureNode(n, depthInBranch));
  const totalH = sizes.reduce((sum, s, i) => sum + s.h + (i > 0 ? SIBLING_GAP : 0), 0);
  let y = cy - totalH / 2;
  for (let i = 0; i < nodes.length; i++) {
    y += sizes[i].h / 2;
    out.set(nodes[i].id, { x, y });
    y += sizes[i].h / 2 + SIBLING_GAP;
  }
}

/** فصل العقد المتداخلة أفقياً على نفس الصف */
function separateHorizontalRow(nodes: D3TreeNode[], depthInBranch: number, out: Map<string, CartesianPoint>) {
  if (nodes.length < 2) return;
  const ordered = [...nodes].sort((a, b) => (out.get(a.id)?.x ?? 0) - (out.get(b.id)?.x ?? 0));
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 1; i < ordered.length; i++) {
      const a = ordered[i - 1];
      const b = ordered[i];
      const pa = out.get(a.id);
      const pb = out.get(b.id);
      if (!pa || !pb) continue;
      const wa = measureNode(a, depthInBranch).w;
      const wb = measureNode(b, depthInBranch).w;
      const need = (wa + wb) / 2 + SIBLING_GAP;
      const have = pb.x - pa.x;
      if (have < need) {
        const push = (need - have) / 2 + 0.5;
        pa.x -= push;
        pb.x += push;
        out.set(a.id, pa);
        out.set(b.id, pb);
        moved = true;
      }
    }
    if (!moved) break;
  }
}

/** فصل العقد المتداخلة عمودياً على نفس العمود */
function separateVerticalColumn(nodes: D3TreeNode[], depthInBranch: number, out: Map<string, CartesianPoint>) {
  if (nodes.length < 2) return;
  const ordered = [...nodes].sort((a, b) => (out.get(a.id)?.y ?? 0) - (out.get(b.id)?.y ?? 0));
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 1; i < ordered.length; i++) {
      const a = ordered[i - 1];
      const b = ordered[i];
      const pa = out.get(a.id);
      const pb = out.get(b.id);
      if (!pa || !pb) continue;
      const ha = measureNode(a, depthInBranch).h;
      const hb = measureNode(b, depthInBranch).h;
      const need = (ha + hb) / 2 + SIBLING_GAP;
      const have = pb.y - pa.y;
      if (have < need) {
        const push = (need - have) / 2 + 0.5;
        pa.y -= push;
        pb.y += push;
        out.set(a.id, pa);
        out.set(b.id, pb);
        moved = true;
      }
    }
    if (!moved) break;
  }
}

function layoutUpwardBranch(
  branchRoot: D3TreeNode,
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
) {
  const parents = parentMap(branchRoot);
  const maxD = maxDepthUnder(branchRoot);
  out.set(branchRoot.id, { ...anchor });

  for (let d = 1; d <= maxD; d++) {
    const layer = nodesAtDepth(branchRoot, d);
    if (!layer.length) continue;
    const y = anchor.y - d * levelGap * TIER_STEP;
    const groups = groupByParent(layer, parents, branchRoot.id);
    const sorted = [...groups.entries()].sort(
      (a, b) => (out.get(a[0])?.x ?? anchor.x) - (out.get(b[0])?.x ?? anchor.x),
    );
    for (const [pid, children] of sorted) {
      const cx = out.get(pid)?.x ?? anchor.x;
      placeRowCentered(children, d, cx, y, out);
    }
    separateHorizontalRow(layer, d, out);
  }
}

function layoutSidewaysBranch(
  branchRoot: D3TreeNode,
  direction: "left" | "right",
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
) {
  const parents = parentMap(branchRoot);
  const maxD = maxDepthUnder(branchRoot);
  const sign = direction === "left" ? -1 : 1;
  out.set(branchRoot.id, { ...anchor });

  for (let d = 1; d <= maxD; d++) {
    const layer = nodesAtDepth(branchRoot, d);
    if (!layer.length) continue;
    const x = anchor.x + sign * d * levelGap * TIER_STEP;
    const groups = groupByParent(layer, parents, branchRoot.id);
    const sorted = [...groups.entries()].sort(
      (a, b) => (out.get(a[0])?.y ?? anchor.y) - (out.get(b[0])?.y ?? anchor.y),
    );
    for (const [pid, children] of sorted) {
      const cy = out.get(pid)?.y ?? anchor.y;
      placeColumnCentered(children, d, x, cy, out);
    }
    separateVerticalColumn(layer, d, out);
  }
}

/** تخطيط فرع واحد كالملصق: محمد طبقات أفقية حول الأب، علي/خليفة أعمدة عمودية */
export function layoutBranchPosterTiers(
  branchRoot: D3TreeNode,
  branch: Exclude<BranchKey, "center">,
  anchor: CartesianPoint,
  levelGap: number,
  out: Map<string, CartesianPoint>,
) {
  const direction = branchDirection(branch);
  if (direction === "up") layoutUpwardBranch(branchRoot, anchor, levelGap, out);
  else layoutSidewaysBranch(branchRoot, direction, anchor, levelGap, out);
}