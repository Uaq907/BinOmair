import { getSession } from "@/lib/auth";
import { getCachedSiteSettings } from "@/lib/tree-data-cache";
import AdminShell from "@/components/AdminShell";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, settings] = await Promise.all([getSession(), getCachedSiteSettings()]);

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