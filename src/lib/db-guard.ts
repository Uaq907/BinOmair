/** يمنع المسح الكامل لقاعدة بيانات الإنتاج (Railway أو المتغيرات الصريحة). */
export function isProductionDatabase(): boolean {
  if (process.env.BLOCK_DB_WIPE === "1" || process.env.BLOCK_DB_WIPE === "true") return true;
  if (process.env.RAILWAY_ENVIRONMENT === "production") return true;
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return true;
  const url = process.env.DATABASE_URL ?? "";
  if (/railway|rlwy\.io/i.test(url)) return true;
  return false;
}

export function refuseDestructiveDb(message: string): never {
  console.error(message);
  console.error("المسح الكامل محظور على Production. استخدم: npm run tree:sync");
  process.exit(1);
}