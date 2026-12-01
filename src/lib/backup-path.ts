import fs from "node:fs";
import path from "node:path";

/** مسار النسخ الاحتياطي — استخدم Volume على Railway عبر BACKUP_DIR=/data/backups */
export function resolveBackupDir(): string {
  const fromEnv = process.env.BACKUP_DIR?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  if (process.env.RAILWAY_ENVIRONMENT) {
    return "/data/backups";
  }
  return path.join(process.cwd(), "artifacts", "backups");
}

export function ensureBackupDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
  if (process.env.RAILWAY_ENVIRONMENT && !process.env.BACKUP_DIR) {
    console.warn(
      "تحذير: لم يُعيَّن BACKUP_DIR على Railway — اربط Volume دائم واضبط BACKUP_DIR=/data/backups",
    );
  }
}

export async function mirrorBackupPayload(payload: object, primaryFile: string) {
  const url = process.env.BACKUP_UPLOAD_URL?.trim();
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.BACKUP_UPLOAD_TOKEN
          ? { Authorization: `Bearer ${process.env.BACKUP_UPLOAD_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ fileName: path.basename(primaryFile), backup: payload }),
    });
    if (!res.ok) console.warn("فشل رفع النسخة الاحتياطية البعيدة:", res.status);
  } catch (e) {
    console.warn("فشل رفع النسخة الاحتياطية البعيدة:", e);
  }
}