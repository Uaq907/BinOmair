import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().email(),
  resetKey: z.string().min(8),
  newPassword: z.string().min(8),
});

/** إعادة تعيين كلمة مرور المشرف عند فقدانها — يتطلب EMERGENCY_ADMIN_RESET_KEY على الخادم */
export async function POST(req: Request) {
  const expected = process.env.EMERGENCY_ADMIN_RESET_KEY;
  if (!expected) {
    return NextResponse.json({ error: "غير متاح" }, { status: 404 });
  }

  const { email, resetKey, newPassword } = schema.parse(await req.json());
  if (resetKey !== expected) {
    return NextResponse.json({ error: "مفتاح غير صحيح" }, { status: 403 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "SUPER_ADMIN" || !user.isActive) {
    return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(newPassword) },
  });

  return NextResponse.json({ ok: true });
}