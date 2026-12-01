import { PrismaClient, Gender } from "@prisma/client";
import bcrypt from "bcryptjs";
import { familySeedTree, type SeedNode } from "./seed-data";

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
  await prisma.auditLog.deleteMany();
  await prisma.changeRequest.deleteMany();
  await prisma.marriage.deleteMany();
  await prisma.user.deleteMany();
  await prisma.person.deleteMany();

  await prisma.systemSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });

  await insertTree(familySeedTree, null);

  const email = process.env.INITIAL_SUPER_ADMIN_EMAIL ?? "uaq907@gmail.com";
  const password = process.env.INITIAL_SUPER_ADMIN_PASSWORD;
  if (!password) {
    throw new Error(
      "حدّد INITIAL_SUPER_ADMIN_PASSWORD في ملف .env قبل تشغيل db:seed",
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