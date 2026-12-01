/**
 * يقارن ترتيب الإخوة في المرجع مع /api/tree على الإنتاج.
 */
import { familySeedTree, type SeedNode } from "../prisma/seed-data";

type OrderRow = { parent: string; children: string[] };

function walkSeed(node: SeedNode, path: string[] = [], out: OrderRow[] = []): OrderRow[] {
  const seg = node.isTreeRoot ? (node.treeDisplayName ?? node.firstName) : node.firstName;
  const p = [...path, seg];
  const kids = node.children ?? [];
  if (kids.length) {
    out.push({ parent: p.join(" > "), children: kids.map((c) => c.firstName) });
  }
  for (const c of kids) walkSeed(c, p, out);
  return out;
}

type ApiNode = { name?: string; children?: ApiNode[] };

function walkApi(node: ApiNode, path: string[] = [], out: OrderRow[] = []): OrderRow[] {
  const label = node.name ?? "?";
  const p = [...path, label];
  const kids = node.children ?? [];
  if (kids.length) {
    out.push({ parent: p.join(" > "), children: kids.map((c) => c.name ?? "?") });
  }
  for (const c of kids) walkApi(c, p, out);
  return out;
}

async function main() {
  const url = process.argv[2] ?? "https://binomair-production.up.railway.app/api/tree";
  const seedOrders = walkSeed(familySeedTree);
  const res = await fetch(url);
  const json = (await res.json()) as { root: ApiNode };
  const apiOrders = walkApi(json.root);

  const byParent = new Map(apiOrders.map((r) => [r.parent, r.children]));
  const mismatches: { parent: string; expected: string[]; actual: string[] }[] = [];

  for (const s of seedOrders) {
    const actual = byParent.get(s.parent);
    if (!actual) {
      mismatches.push({ parent: s.parent, expected: s.children, actual: [] });
      continue;
    }
    if (JSON.stringify(s.children) !== JSON.stringify(actual)) {
      mismatches.push({ parent: s.parent, expected: s.children, actual });
    }
  }

  console.log(
    JSON.stringify(
      {
        parentsCompared: seedOrders.length,
        mismatches: mismatches.length,
        sample: mismatches.slice(0, 12),
      },
      null,
      2,
    ),
  );
  process.exit(mismatches.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});