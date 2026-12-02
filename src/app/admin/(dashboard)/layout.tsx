import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, settings] = await Promise.all([
    getSession(),
    prisma.systemSettings.findUnique({
      where: { id: "default" },
      select: { siteTitle: true },
    }),
  ]);

  return (
    <AdminShell
      email={session?.email}
      role={session?.role}
      siteTitle={settings?.siteTitle ?? "لوحة الإدارة"}
    >
      {children}
    </AdminShell>
  );
}