import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true } } },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">سجل التعديلات</h1>
      <div className="space-y-2 text-sm">
        {logs.map((log) => (
          <div key={log.id} className="rounded border bg-white p-3">
            <strong>{log.action}</strong> — {log.entity} {log.entityId}
            <br />
            <span className="text-gray-500">
              {log.user?.email ?? "—"} — {new Date(log.createdAt).toLocaleString("ar-AE")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}