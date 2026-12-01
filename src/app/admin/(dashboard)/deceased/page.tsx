import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DeceasedPage() {
  const list = await prisma.person.findMany({
    where: { isDeceased: true },
    orderBy: { firstName: "asc" },
    select: {
      id: true,
      firstName: true,
      deathDate: true,
      graveNumber: true,
    },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">المتوفون والقبور</h1>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-right">الاسم</th>
              <th className="p-3 text-right">تاريخ الوفاة</th>
              <th className="p-3 text-right">رقم القبر</th>
              <th className="p-3 text-right">إجراء</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3">{p.firstName}</td>
                <td className="p-3">
                  {p.deathDate ? new Date(p.deathDate).toLocaleDateString("ar-AE") : "—"}
                </td>
                <td className="p-3">{p.graveNumber ?? "—"}</td>
                <td className="p-3">
                  <Link href={`/admin/members?edit=${p.id}`} className="text-blue-600 hover:underline">
                    تعديل
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}