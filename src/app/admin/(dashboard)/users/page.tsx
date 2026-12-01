import { prisma } from "@/lib/prisma";
import { getSession, canManageAll } from "@/lib/auth";
import UsersManager from "@/components/UsersManager";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const session = await getSession();
  if (!session || !canManageAll(session.role)) {
    return <p className="text-red-600">هذه الصفحة للمشرف الأعلى فقط.</p>;
  }

  const people = await prisma.person.findMany({
    orderBy: { firstName: "asc" },
    select: { id: true, firstName: true },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">المستخدمون والصلاحيات</h1>
      <UsersManager people={people} />
    </div>
  );
}