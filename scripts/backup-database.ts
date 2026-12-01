/**
 * نسخة احتياطية JSON كاملة (أشخاص، زيجات، إعدادات، حسابات دون كلمات مرور).
 * المسار: BACKUP_DIR (يفضل Volume على Railway: /data/backups)
 * رفع اختياري: BACKUP_UPLOAD_URL + BACKUP_UPLOAD_TOKEN
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { ensureBackupDir, mirrorBackupPayload, resolveBackupDir } from "../src/lib/backup-path";

const prisma = new PrismaClient();

async function main() {
  const outDir = resolveBackupDir();
  ensureBackupDir(outDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = path.join(outDir, `backup-${stamp}.json`);

  const [persons, marriages, settings, users] = await Promise.all([
    prisma.person.findMany(),
    prisma.marriage.findMany(),
    prisma.systemSettings.findUnique({ where: { id: "default" } }),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        role: true,
        personId: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ]);

  const payload = {
    backedUpAt: new Date().toISOString(),
    counts: {
      persons: persons.length,
      marriages: marriages.length,
      users: users.length,
    },
    persons,
    marriages,
    settings,
    users,
  };

  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), "utf8");
  await mirrorBackupPayload(payload, outFile);

  const mirrorLocal = process.env.BACKUP_MIRROR_PATH?.trim();
  if (mirrorLocal) {
    const mirrorDir = path.resolve(mirrorLocal);
    ensureBackupDir(mirrorDir);
    const mirrorFile = path.join(mirrorDir, path.basename(outFile));
    fs.copyFileSync(outFile, mirrorFile);
    console.log(JSON.stringify({ mirroredTo: mirrorFile }));
  }

  console.log(JSON.stringify({ ok: true, file: outFile, dir: outDir, counts: payload.counts }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());