"use client";

import { useState } from "react";
import type { UserRole } from "@prisma/client";
import AdminSidebar from "@/components/AdminSidebar";

type Props = {
  email?: string;
  role?: UserRole;
  siteTitle?: string;
  children: React.ReactNode;
};

export default function AdminShell({ email, role, siteTitle, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col md:flex-row" dir="rtl">
      <header className="flex items-center justify-between border-b border-[#c9a227]/30 bg-[#14243d] px-3 py-2 text-[#f5f0e8] md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg border border-[#c9a227]/50 px-3 py-1.5 text-sm text-[#c9a227]"
        >
          {mobileOpen ? "إخفاء القائمة" : "القائمة"}
        </button>
        <span className="text-sm font-bold">لوحة الإدارة</span>
      </header>

      <AdminSidebar
        email={email}
        role={role}
        siteTitle={siteTitle}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="min-h-0 min-w-0 flex-1 bg-[#f4f0e8] p-3 md:p-6">{children}</div>
    </div>
  );
}