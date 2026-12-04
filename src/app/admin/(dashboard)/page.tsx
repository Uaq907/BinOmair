import Link from "next/link";
import DetachedPersonsBanner from "@/components/admin/DetachedPersonsBanner";
import { prisma } from "@/lib/prisma";
import { getCachedDetachedPersons } from "@/lib/tree-data-cache";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [total, deceased, pending, users, detached] = await Promise.all([
    prisma.person.count(),
    prisma.person.count({ where: { isDeceased: true } }),
    prisma.changeRequest.count({ where: { status: "PENDING" } }),
    prisma.user.count(),
    getCachedDetachedPersons(),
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
      <DetachedPersonsBanner persons={detached} />
      <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
        <p className="font-medium text-blue-900">الاستيراد والتصدير (Excel)</p>
        <p className="mt-1 text-blue-800">
          حمّل نموذج .xlsx، املأه، ثم ارفعه للمعاينة والإضافة أو إرسال طلبات المراجعة.
        </p>
        <Link
          href="/admin/bulk-upload"
          className="mt-3 inline-block rounded-lg bg-blue-700 px-4 py-2 text-white hover:bg-blue-800"
        >
          فتح صفحة Excel
        </Link>
      </div>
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