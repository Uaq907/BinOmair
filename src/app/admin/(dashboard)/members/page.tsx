import { prisma } from "@/lib/prisma";
import MemberEditor from "@/components/MemberEditor";

export const dynamic = "force-dynamic";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { edit } = await searchParams;
  const people = await prisma.person.findMany({
    orderBy: { firstName: "asc" },
    select: {
      id: true,
      firstName: true,
      gender: true,
      fatherId: true,
      motherId: true,
    },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">أفراد العائلة</h1>
      <MemberEditor people={people} editId={edit} />
    </div>
  );
}