import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll, hashPassword } from "@/lib/auth";

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["FAMILY_MEMBER", "MODERATOR", "SUPER_ADMIN"]),
  personId: z.string().nullable().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      personId: true,
      isActive: true,
      createdAt: true,
      person: { select: { firstName: true } },
    },
  });

  return NextResponse.json(users);
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const body = createSchema.parse(await req.json());
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) {
    return NextResponse.json({ error: "البريد مستخدم مسبقاً" }, { status: 400 });
  }

  const user = await prisma.user.create({
    data: {
      email: body.email,
      passwordHash: await hashPassword(body.password),
      role: body.role,
      personId: body.personId ?? null,
    },
    select: { id: true, email: true, role: true, personId: true, isActive: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.id,
      action: "CREATE",
      entity: "User",
      entityId: user.id,
      details: { email: user.email, role: user.role },
    },
  });

  return NextResponse.json(user, { status: 201 });
}