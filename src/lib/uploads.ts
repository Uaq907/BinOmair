import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 5 * 1024 * 1024;

/** مسار ثابت لـ Turbopack — يمنع تضمين المشروع كاملاً في حزمة الخادم */
const UPLOAD_ROOT =
  process.env.UPLOAD_DIR ??
  path.join(/* turbopackIgnore: true */ process.cwd(), "data", "uploads");

export function uploadDir() {
  return UPLOAD_ROOT;
}

export async function ensureUploadDir() {
  await mkdir(uploadDir(), { recursive: true });
}

export async function saveUpload(file: File): Promise<string> {
  if (!ALLOWED.has(file.type)) {
    throw new Error("نوع الصورة غير مدعوم.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("حجم الصورة أكبر من 5 ميجابايت.");
  }
  await ensureUploadDir();
  const ext =
    file.type === "image/jpeg"
      ? "jpg"
      : file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "gif";
  const name = `${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(
    path.join(/* turbopackIgnore: true */ UPLOAD_ROOT, name),
    buffer,
  );
  return `/api/uploads/${name}`;
}

export async function readUpload(filename: string) {
  const safe = path.basename(filename);
  const full = path.join(/* turbopackIgnore: true */ UPLOAD_ROOT, safe);
  return readFile(/* turbopackIgnore: true */ full);
}

export function contentTypeFor(filename: string) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "application/octet-stream";
}