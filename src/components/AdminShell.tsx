"use client";

import Link from "next/link";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";

const links = [
  { href: "/admin", label: "الرئيسية" },
  { href: "/admin/tree", label: "شجرة العائلة" },
  { href: "/admin/members", label: "أفراد العائلة" },
  { href: "/admin/bulk-upload", label: "رفع جماعي" },
  { href: "/admin/relations", label: "شجرة العلاقات" },
  { href: "/admin/deceased", label: "المتوفون والقبور" },
  { href: "/admin/requests", label: "طلبات الإضافة" },
  { href: "/admin/users", label: "المستخدمون" },
  { href: "/admin/audit", label: "سجل التعديلات" },
  { href: "/admin/settings", label: "الإعدادات" },
];

type Props = {
  email?: string;
  role?: string;
  children: React.ReactNode;
};

export default function AdminShell({ email, role, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col md:flex-row" dir="rtl">
      <header className="flex items-center justify-between border-b bg-white px-3 py-2 md:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded border px-3 py-1.5 text-sm">
          {open ? "إخفاء القائمة" : "القائمة"}
        </button>
        <span className="text-sm font-bold text-blue-900">لوحة التحكم</span>
      </header>

      <aside
        className={`shrink-0 border-l bg-white p-4 transition-all md:block md:w-56 ${
          open ? "block w-full" : "hidden"
        }`}
      >
        <p className="mb-4 hidden text-sm font-bold text-blue-900 md:block">لوحة التحكم</p>
        {email && (
          <p className="mb-4 text-xs text-gray-500">
            {email}
            <br />
            {role}
          </p>
        )}
        <nav className="flex flex-col gap-1 text-sm">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="rounded px-2 py-2 hover:bg-blue-50"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 rounded px-2 py-2 text-gray-600 hover:bg-gray-50"
          >
            معاينة الموقع
          </Link>
          <LogoutButton />
        </nav>
      </aside>

      <div className="min-h-0 min-w-0 flex-1 p-3 md:p-6">{children}</div>
    </div>
  );
}