/**
 * عدّ تداخل العقد على الشجرة الكاملة (من API) — دون متصفح.
 */
import fs from "node:fs";
import path from "node:path";
import type { D3TreeNode } from "../src/lib/tree";
import { computeLayout } from "../src/lib/tree-layout-styles";
import { computeBranchMap, maxDepth } from "../src/lib/tree-ui";
import { measureLayoutNode } from "../src/lib/layout-node-metrics";
import type { CartesianPoint } from "../src/lib/ornate-cartesian-layout";
import type { BranchKey } from "../src/lib/branch-colors";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  "https://binomair-production.up.railway.app";

const styles = ["cartesian", "classic", "radial"] as const;

function countOverlap(
  root: D3TreeNode,
  positions: Map<string, CartesianPoint>,
  branchMap: Map<string, BranchKey>,
): number {
  type Box = { x: number; y: number; w: number; h: number };
  const boxes: Box[] = [];
  const walk = (n: D3TreeNode, d: number) => {
    const p = positions.get(n.id);
    if (p) {
      const { w, h } = measureLayoutNode(n, Math.max(0, d - 1), undefined, {
        isTreeRoot: Boolean(n.data.isTreeRoot),
      });
      boxes.push({ x: p.x, y: p.y, w: w + 28, h: h + 28 });
    }
    for (const c of n.children ?? []) walk(c, d + 1);
  };
  walk(root, 0);

  let pairs = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const overlapX = a.w / 2 + b.w / 2 - Math.abs(a.x - b.x);
      const overlapY = a.h / 2 + b.h / 2 - Math.abs(a.y - b.y);
      if (overlapX > 2 && overlapY > 2) pairs++;
    }
  }
  return pairs;
}

function countNodes(n: D3TreeNode): number {
  let c = 1;
  for (const ch of n.children ?? []) c += countNodes(ch);
  return c;
}

async function main() {
  const res = await fetch(`${BASE.replace(/\/$/, "")}/api/tree`);
  if (!res.ok) throw new Error(`tree API ${res.status}`);
  const data = (await res.json()) as { root: D3TreeNode };
  const root = data.root;
  const nodes = countNodes(root);
  const branchMap = computeBranchMap(root);
  const depthMax = maxDepth(root);
  const viewport = { w: 1440, h: 900 };

  const rows: object[] = [];
  for (const style of styles) {
    const t0 = performance.now();
    const laid = computeLayout(style, root, 88, depthMax, undefined, branchMap, viewport);
    const ms = performance.now() - t0;
    let pairs = 0;
    if (style !== "radial") {
      const positions = new Map<string, CartesianPoint>();
      laid.rootNode.each((n) => {
        positions.set(n.data.id, { x: n.x, y: n.y });
      });
      pairs = countOverlap(root, positions, branchMap);
    }
    rows.push({ style, ms: Math.round(ms), overlapPairs: pairs, nodes });
  }

  const outDir = path.join(process.cwd(), "artifacts", "perf");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "layout-overlap-full.json");
  const payload = { at: new Date().toISOString(), baseUrl: BASE, nodes, rows };
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify({ ok: true, outPath, ...payload }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});