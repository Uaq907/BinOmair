import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";

const layoutValues = ["cartesian", "radial", "classic"] as const;

const schema = z.object({
  siteTitle: z.string().min(1).optional(),
  showMalePhotosPublic: z.boolean().optional(),
  showPhonesPublic: z.boolean().optional(),
  treeLayoutStyle: z.enum(layoutValues).optional(),
  publicTreeLayout: z.enum(layoutValues).optional(),
});

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const data = schema.parse(await req.json());
  const settings = await prisma.systemSettings.update({
    where: { id: "default" },
    data,
  });

  return NextResponse.json(settings);
}