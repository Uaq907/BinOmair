/**
 * مقارنة مسارات المرجع مع شجرة الإنتاج (شخصاً بشخص عبر المسار الكامل).
 */
import { readFileSync } from "node:fs";
import { listReferencePersons } from "./lib/reference-paths";

type ApiNode = {
  name?: string;
  children?: ApiNode[];
};

function walkApi(node: ApiNode, path: string[] = [], out: string[] = []): string[] {
  const label = node.name ?? "?";
  const p = [...path, label];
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
  const seedPaths = listReferencePersons().map((r) => r.pathKey);
  const apiRoot = await loadApi(arg);
  const apiPaths = walkApi(apiRoot);

  const seedSet = new Set(seedPaths);
  const apiSet = new Set(apiPaths);

  const missingFromApi = [...seedSet].filter((p) => !apiSet.has(p));
  const extraInApi = [...apiSet].filter((p) => !seedSet.has(p));

  const report = {
    referenceCount: seedPaths.length,
    apiPathCount: apiPaths.length,
    missingFromProduction: missingFromApi.length,
    extraInProduction: extraInApi.length,
    missingPaths: missingFromApi,
    extraPaths: extraInApi,
  };

  console.log(JSON.stringify(report, null, 2));
  process.exit(missingFromApi.length || extraInApi.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});