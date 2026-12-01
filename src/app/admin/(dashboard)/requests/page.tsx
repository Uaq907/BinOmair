import { prisma } from "@/lib/prisma";
import { getSession, canModerate } from "@/lib/auth";
import RequestActions from "@/components/RequestActions";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const session = await getSession();
  const canReview = session && canModerate(session.role);
  const requests = await prisma.changeRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">طلبات الإضافة والتعديل</h1>
      <div className="space-y-3">
        {requests.map((r) => (
          <div key={r.id} className="rounded-xl border bg-white p-4 text-sm">
            <p>
              <strong>{r.type}</strong> — {r.status} — {r.submittedBy ?? "زائر"}
            </p>
            <pre className="mt-2 overflow-x-auto rounded bg-gray-50 p-2 text-xs">
              {JSON.stringify(r.payload, null, 2)}
            </pre>
            {canReview && r.status === "PENDING" && <RequestActions id={r.id} />}
          </div>
        ))}
        {!requests.length && <p className="text-gray-500">لا توجد طلبات.</p>}
      </div>
    </div>
  );
}