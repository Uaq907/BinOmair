/**
 * مقارنة مسارات الشجرة في seed-data مع بيانات الإنتاج (ملف JSON أو API).
 * الاستخدام:
 *   npx tsx scripts/compare-seed-production.ts
 *   npx tsx scripts/compare-seed-production.ts --url https://binomair-production.up.railway.app/api/tree
 */
import { readFileSync } from "node:fs";
import { familySeedTree, type SeedNode } from "../prisma/seed-data";

function walkSeed(node: SeedNode, path: string[] = [], out: string[] = []): string[] {
  const p = [...path, node.firstName];
  out.push(p.join(" > "));
  for (const c of node.children ?? []) walkSeed(c, p, out);
  return out;
}

type ApiNode = {
  firstName?: string;
  name?: string;
  data?: { firstName?: string };
  children?: ApiNode[];
};

function walkApi(node: ApiNode, path: string[] = [], out: string[] = []): string[] {
  const name = node.firstName ?? node.data?.firstName ?? node.name ?? "?";
  const p = [...path, name];
  out.push(p.join(" > "));
  for (const c of node.children ?? []) walkApi(c, p, out);
  return out;
}

async function loadApi(urlOrFile: string): Promise<ApiNode> {
  if (urlOrFile.startsWith("http")) {
    const res = await fetch(urlOrFile);
    const json = (await res.json()) as { root: ApiNode };
    return json.root;
  }
  const raw = readFileSync(urlOrFile, "utf8");
  const json = JSON.parse(raw) as { root: ApiNode };
  return json.root;
}

async function main() {
  const arg = process.argv[2] ?? "https://binomair-production.up.railway.app/api/tree";
  const seedPaths = walkSeed(familySeedTree);
  const apiRoot = await loadApi(arg);
  const apiPaths = walkApi(apiRoot);

  const seedSet = new Set(seedPaths);
  const apiSet = new Set(apiPaths);

  const missingFromApi = [...seedSet].filter((p) => !apiSet.has(p));
  const extraInApi = [...apiSet].filter((p) => !seedSet.has(p));

  console.log("عدد العقد في seed:", seedPaths.length);
  console.log("عدد العقد في API:", apiPaths.length);
  console.log("غير موجودة في الإنتاج:", missingFromApi.length);
  console.log("زائدة في الإنتاج:", extraInApi.length);

  if (missingFromApi.length) {
    console.log("\n--- أول 30 مفقودة في الإنتاج ---");
    missingFromApi.slice(0, 30).forEach((p) => console.log(p));
  }
  if (extraInApi.length) {
    console.log("\n--- أول 30 زائدة في الإنتاج ---");
    extraInApi.slice(0, 30).forEach((p) => console.log(p));
  }

  process.exit(missingFromApi.length || extraInApi.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});