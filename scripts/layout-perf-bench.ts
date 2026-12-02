/**
 * قياس أداء التخطيط على أشجار اصطناعية في الذاكرة فقط — لا يمس قاعدة الإنتاج.
 */
import { performance } from "node:perf_hooks";
import fs from "node:fs";
import path from "node:path";
import type { D3TreeNode } from "../src/lib/tree";
import { computeLayout } from "../src/lib/tree-layout-styles";
type BenchRow = { size: number; style: string; ms: number; extent: number };

function personData(id: string, name: string, isRoot: boolean) {
  return {
    id,
    firstName: name,
    gender: "MALE" as const,
    isDeceased: false,
    isTreeRoot: isRoot,
    photoUrl: null,
    fatherId: null,
    motherId: null,
    showPhotoPublic: true,
  };
}

/** شجرة عريضة بعرض BFS لتجنب عمق مفرط في الاختبار الاصطناعي. */
function syntheticTree(targetNodes: number): D3TreeNode {
  let n = 0;
  const rootId = `s${n++}`;
  const root: D3TreeNode = {
    id: rootId,
    name: "root",
    data: personData(rootId, "root", true),
    children: [],
  };
  const queue: D3TreeNode[] = [root];
  const fanout = 10;
  while (n < targetNodes && queue.length > 0) {
    const node = queue.shift()!;
    const budget = Math.min(fanout, targetNodes - n);
    for (let i = 0; i < budget; i++) {
      const id = `s${n++}`;
      const child: D3TreeNode = {
        id,
        name: `n${id}`,
        data: personData(id, `n${id}`, false),
        children: [],
      };
      (node.children ??= []).push(child);
      queue.push(child);
    }
  }
  return root;
}

function countNodes(n: D3TreeNode): number {
  let c = 1;
  for (const ch of n.children ?? []) c += countNodes(ch);
  return c;
}

const targets = [1000, 5000, 10000];
const styles = ["cartesian", "classic", "radial"] as const;
const rows: BenchRow[] = [];

for (const target of targets) {
  const root = syntheticTree(target);
  const actual = countNodes(root);
  const depthMax = 24;

  for (const style of styles) {
    const t0 = performance.now();
    const laid = computeLayout(style, root, 72, depthMax, undefined, undefined, null);
    const ms = performance.now() - t0;
    rows.push({
      size: actual,
      style,
      ms: Math.round(ms * 10) / 10,
      extent: laid.extent,
    });
  }
}

const outDir = path.join(process.cwd(), "artifacts", "perf");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "layout-perf.json");
fs.writeFileSync(outPath, JSON.stringify({ at: new Date().toISOString(), rows }, null, 2));
console.log(JSON.stringify({ ok: true, outPath, rows }, null, 2));