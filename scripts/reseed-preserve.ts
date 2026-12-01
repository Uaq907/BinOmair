/** إعادة تحميل الشجرة من seed-data مع حفظ حسابات المستخدمين */
process.env.SEED_PRESERVE_USERS = "1";
await import("../prisma/seed.ts");