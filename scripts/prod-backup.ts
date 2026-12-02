/**
 * نسخة احتياطية كاملة من الإنتاج عبر API الأشخاص + التحقق من العدد.
 * لا يحذف ولا يعدّل البيانات.
 */
import fs from "node:fs";
import path from "node:path";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  "https://binomair-production.up.railway.app";

async function main() {
  const base = BASE.replace(/\/$/, "");
  const [personsRes, healthRes] = await Promise.all([
    fetch(`${base}/api/persons`),
    fetch(`${base}/api/health`),
  ]);
  if (!healthRes.ok) throw new Error(`health ${healthRes.status}`);
  if (!personsRes.ok) throw new Error(`persons ${personsRes.status}`);

  const persons = await personsRes.json();
  const treeRes = await fetch(`${base}/api/tree`);
  const treeJson = treeRes.ok ? await treeRes.json() : null;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.cwd(), "artifacts", "backups");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `prod-api-snapshot-${stamp}.json`);

  const payload = {
    backedUpAt: new Date().toISOString(),
    source: base,
    counts: {
      persons: Array.isArray(persons) ? persons.length : 0,
      hasFullTree: Boolean(treeJson?.root),
    },
    persons,
    tree: treeJson,
  };

  fs.writeFileSync(outFile, JSON.stringify(payload), "utf8");
  const size = fs.statSync(outFile).size;
  assertBackup(payload);

  console.log(
    JSON.stringify(
      {
        ok: true,
        file: outFile,
        bytes: size,
        personCount: payload.counts.persons,
        verified: true,
      },
      null,
      2,
    ),
  );
}

function assertBackup(payload: { persons: unknown[]; counts: { persons: number } }) {
  if (!Array.isArray(payload.persons)) throw new Error("persons ليست مصفوفة");
  if (payload.persons.length !== payload.counts.persons) {
    throw new Error("تناقض في عدد الأشخاص");
  }
  if (payload.counts.persons < 1) throw new Error("نسخة فارغة");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});