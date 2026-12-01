import { getSession } from "@/lib/auth";
import AdminShell from "@/components/AdminShell";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <AdminShell email={session?.email} role={session?.role}>
      {children}
    </AdminShell>
  );
}