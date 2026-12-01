/**
 * @deprecated لا يُستخدم على الإنتاج — يحذف الأشخاص.
 * استخدم: npx tsx scripts/sync-reference-tree.ts
 */
console.error("استخدم scripts/sync-reference-tree.ts للمزامنة دون حذف.");
console.error("لبذر مدمر (تطوير فقط): SEED_FULL_WIPE=1 SEED_PRESERVE_USERS=1 npx tsx prisma/seed.ts");
process.exit(1);

export {};