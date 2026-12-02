import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  preferredTreeLayout: z.enum(["cartesian", "classic", "radial"]).optional(),
});

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const body = schema.parse(await req.json());
  if (body.preferredTreeLayout === undefined) {
    return NextResponse.json({ error: "لا توجد تفضيلات" }, { status: 400 });
  }

  const user = await prisma.user.update({
    where: { id: session.id },
    data: { preferredTreeLayout: body.preferredTreeLayout },
    select: { id: true, preferredTreeLayout: true },
  });

  return NextResponse.json(user);
}