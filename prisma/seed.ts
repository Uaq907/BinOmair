import { PrismaClient, Gender } from "@prisma/client";
import bcrypt from "bcryptjs";
import { familySeedTree, type SeedNode } from "./seed-data";
import { isProductionDatabase, refuseDestructiveDb } from "../src/lib/db-guard";

const prisma = new PrismaClient();

async function insertTree(node: SeedNode, fatherId: string | null) {
  const created = await prisma.person.create({
    data: {
      firstName: node.firstName,
      gender: node.gender as Gender,
      fatherId,
      motherId: null,
      isTreeRoot: node.isTreeRoot ?? false,
      treeDisplayName: node.treeDisplayName ?? null,
    },
  });

  for (const child of node.children ?? []) {
    await insertTree(child, created.id);
  }

  return created.id;
}

async function main() {
  if (isProductionDatabase()) {
    refuseDestructiveDb("محظور: المسح الكامل لقاعدة Production — استخدم scripts/sync-reference-tree.ts");
  }
  if (process.env.SEED_FULL_WIPE !== "1") {
    console.error(
      "⚠️ prisma/seed.ts يحذف كل الأشخاص. للإنتاج استخدم: npx tsx scripts/sync-reference-tree.ts",
    );
    console.error("للتطوير المحلي فقط: SEED_FULL_WIPE=1 npm run db:seed");
    process.exit(1);
  }

  const preserveUsers = process.env.SEED_PRESERVE_USERS === "1";

  await prisma.auditLog.deleteMany();
  await prisma.changeRequest.deleteMany();
  await prisma.marriage.deleteMany();
  if (preserveUsers) {
    await prisma.user.updateMany({ data: { personId: null } });
  } else {
    await prisma.user.deleteMany();
  }
  await prisma.person.deleteMany();

  await prisma.systemSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });

  await insertTree(familySeedTree, null);

  const email = process.env.INITIAL_SUPER_ADMIN_EMAIL ?? "uaq907@gmail.com";
  const password = process.env.INITIAL_SUPER_ADMIN_PASSWORD;

  const existingAdmin = await prisma.user.findFirst({
    where: { role: "SUPER_ADMIN" },
  });

  if (existingAdmin) {
    console.log("تم تحديث الشجرة — حسابات المستخدمين محفوظة.");
    return;
  }

  if (!password) {
    throw new Error(
      "حدّد INITIAL_SUPER_ADMIN_PASSWORD في .env لأول تهيئة، أو استخدم SEED_PRESERVE_USERS=1 مع حساب موجود.",
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: "SUPER_ADMIN",
    },
  });

  console.log("تم تهيئة قاعدة البيانات والشجرة الأولية.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());