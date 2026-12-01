import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [total, deceased, pending, users] = await Promise.all([
    prisma.person.count(),
    prisma.person.count({ where: { isDeceased: true } }),
    prisma.changeRequest.count({ where: { status: "PENDING" } }),
    prisma.user.count(),
  ]);

  const stats = [
    { label: "إجمالي الأفراد", value: total },
    { label: "المتوفون", value: deceased },
    { label: "طلبات قيد المراجعة", value: pending },
    { label: "المستخدمون", value: users },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">الإحصائيات</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-white p-4 shadow-sm">
            <p className="text-sm text-gray-500">{s.label}</p>
            <p className="text-3xl font-bold text-blue-700">{s.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}