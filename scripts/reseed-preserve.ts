/** إعادة تحميل الشجرة من seed-data مع حفظ حسابات المستخدمين */
import { spawnSync } from "node:child_process";

process.env.SEED_PRESERVE_USERS = "1";
const r = spawnSync("npx", ["tsx", "prisma/seed.ts"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});
process.exit(r.status ?? 1);

export {};