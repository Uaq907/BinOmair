/**
 * تقرير نهائي قبل النشر: عدد المرجع، المقارنة مع API، وأشخاص إضافيون في DB.
 */
import { spawnSync } from "node:child_process";

function run(cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { shell: true, encoding: "utf8" });
  return { code: r.status ?? 1, out: (r.stdout || "") + (r.stderr || "") };
}

async function main() {
  const url = process.argv[2] ?? "https://binomair-production.up.railway.app/api/tree";
  console.log("=== نسخة احتياطية ===");
  const backup = run("npx", ["tsx", "scripts/backup-database.ts"]);
  console.log(backup.out);

  console.log("\n=== تدقيق قاعدة البيانات (مسارات) ===");
  const audit = run("npx", ["tsx", "scripts/audit-tree-persons.ts"]);
  console.log(audit.out);

  console.log("\n=== مقارنة API ===");
  const compare = run("npx", ["tsx", "scripts/compare-seed-production.ts", url]);
  console.log(compare.out);

  process.exit(Math.max(audit.code, compare.code));
}

main();