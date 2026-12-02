import { prisma } from "@/lib/prisma";
import { parseTreeLayoutStyle, type TreeLayoutStyle } from "@/lib/tree-layout-styles";

export const TREE_LAYOUT_STORAGE_KEY = "binomair.treeLayout.v1";

export async function resolveInitialTreeLayout(opts: {
  userId: string | null;
  context: "admin" | "public";
}): Promise<TreeLayoutStyle> {
  const settings = await prisma.systemSettings.findUnique({ where: { id: "default" } });

  if (opts.userId) {
    const user = await prisma.user.findUnique({
      where: { id: opts.userId },
      select: { preferredTreeLayout: true },
    });
    if (user?.preferredTreeLayout) {
      return parseTreeLayoutStyle(user.preferredTreeLayout);
    }
  }

  if (opts.context === "public") {
    return parseTreeLayoutStyle(settings?.publicTreeLayout ?? "classic");
  }
  return parseTreeLayoutStyle(settings?.treeLayoutStyle ?? "cartesian");
}