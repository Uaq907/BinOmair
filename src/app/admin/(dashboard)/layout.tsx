import Link from "next/link";
import { getSession } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

const links = [
  { href: "/admin", label: "الرئيسية" },
  { href: "/admin/tree", label: "شجرة العائلة" },
  { href: "/admin/members", label: "أفراد العائلة" },
  { href: "/admin/deceased", label: "المتوفون والقبور" },
  { href: "/admin/requests", label: "طلبات الإضافة" },
  { href: "/admin/users", label: "المستخدمون" },
  { href: "/admin/audit", label: "سجل التعديلات" },
  { href: "/admin/settings", label: "الإعدادات" },
];

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <div className="flex min-h-screen" dir="rtl">
      <aside className="w-56 shrink-0 border-l bg-white p-4">
        <p className="mb-4 text-sm font-bold text-blue-900">لوحة التحكم</p>
        {session && (
          <p className="mb-4 text-xs text-gray-500">
            {session.email}
            <br />
            {session.role}
          </p>
        )}
        <nav className="flex flex-col gap-1 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded px-2 py-1.5 hover:bg-blue-50">
              {l.label}
            </Link>
          ))}
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 rounded px-2 py-1.5 text-gray-600 hover:bg-gray-50"
          >
            معاينة الموقع العام (تبويب جديد)
          </Link>
          <LogoutButton />
        </nav>
      </aside>
      <div className="flex-1 p-6">{children}</div>
    </div>
  );
}