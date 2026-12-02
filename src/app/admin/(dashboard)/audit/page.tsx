import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";
import AuditLogClient from "@/components/AuditLogClient";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const session = await getSession();
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true } } },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">سجل التعديلات والاسترجاع</h1>
      <AuditLogClient
        logs={logs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        }))}
        canRestore={Boolean(session && canManageAll(session.role))}
      />
    </div>
  );
}