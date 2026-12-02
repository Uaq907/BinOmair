import type { UserRole } from "@prisma/client";

/** نسخة آمنة للعميل — تطابق src/lib/auth.ts دون استيراد next/headers */
function canEditFamily(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "MODERATOR" || role === "FAMILY_MEMBER";
}
function canModerate(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "MODERATOR";
}
function canManageAll(role: UserRole) {
  return role === "SUPER_ADMIN";
}

/** من يرى عنصر القائمة — يُختبر في الواجهة فقط؛ الصفحة تبقى مصدر الحقيقة */
export type AdminNavAccess = "session" | "editFamily" | "moderate" | "super";

export type AdminNavItem = {
  href: string;
  label: string;
  /** وصف مختصر يظهر في القائمة الموسعة أو عند التمرير */
  detail: string;
  access: AdminNavAccess;
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: AdminNavItem[];
  /** تفاصيل التصنيف — تظهر أسفل عنوان المجموعة */
  summary: string;
};

export const ADMIN_NAV_HOME: AdminNavItem = {
  href: "/admin",
  label: "الرئيسية",
  detail: "إحصائيات سريعة وروابط للمهام الشائعة",
  access: "session",
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "family",
    label: "إدارة العائلة",
    summary: "استكشاف الشجرة، الأفراد، الزواج والمتوفون",
    items: [
      {
        href: "/admin/tree",
        label: "شجرة العائلة",
        detail: "عرض تفاعلي، تخطيطات، إضافة من الفروع، تصدير GEDCOM",
        access: "session",
      },
      {
        href: "/admin/members",
        label: "أفراد العائلة",
        detail: "بحث وتحرير بطاقات الأفراد (توجيه لشجرة الإدارة)",
        access: "session",
      },
      {
        href: "/admin/relations",
        label: "الزواج والعلاقات",
        detail: "اختيار تسلسلي، إضافة، ربط وتعديل العلاقات دون دمج",
        access: "editFamily",
      },
      {
        href: "/admin/deceased",
        label: "المتوفون والقبور",
        detail: "سجل المتوفين وأرقام القبور",
        access: "session",
      },
    ],
  },
  {
    id: "data",
    label: "إدارة البيانات",
    summary: "استيراد، طلبات، سجل تدقيق ونسخ احتياطي",
    items: [
      {
        href: "/admin/bulk-upload",
        label: "الاستيراد والتصدير",
        detail: "رفع CSV جماعي واستيراد GEDCOM (إضافة فقط)",
        access: "editFamily",
      },
      {
        href: "/admin/requests",
        label: "طلبات الإضافة",
        detail: "مراجعة طلبات الزوار وأفراد العائلة",
        access: "session",
      },
      {
        href: "/admin/audit",
        label: "سجل التعديلات",
        detail: "من غيّر ماذا ومتى — استرجاع للمشرف الأعلى",
        access: "session",
      },
      {
        href: "/admin/settings#backup",
        label: "النسخ الاحتياطي والاسترجاع",
        detail: "تصدير JSON — الاسترجاع من سجل التعديلات",
        access: "super",
      },
    ],
  },
  {
    id: "system",
    label: "إدارة النظام",
    summary: "مستخدمون، تخطيط الشجرة، خصوصية وعنوان الموقع",
    items: [
      {
        href: "/admin/users",
        label: "المستخدمون والصلاحيات",
        detail: "حسابات الدخول وأدوار SUPER / MODERATOR / FAMILY / VIEWER",
        access: "super",
      },
      {
        href: "/admin/settings#tree",
        label: "إعدادات الشجرة",
        detail: "شكل الشجرة في الإدارة والعرض العام",
        access: "super",
      },
      {
        href: "/admin/settings#privacy",
        label: "إعدادات الخصوصية",
        detail: "صور الذكور وأرقام الهواتف للزوار",
        access: "super",
      },
      {
        href: "/admin/settings",
        label: "الإعدادات العامة",
        detail: "عنوان الموقع وتغيير كلمة المرور",
        access: "session",
      },
    ],
  },
];

export function canSeeAdminNavItem(access: AdminNavAccess, role: UserRole | undefined): boolean {
  if (!role) return false;
  switch (access) {
    case "session":
      return true;
    case "editFamily":
      return canEditFamily(role);
    case "moderate":
      return canModerate(role);
    case "super":
      return canManageAll(role);
    default:
      return false;
  }
}

export function isNavItemActive(pathname: string, href: string): boolean {
  const base = href.split("#")[0]!;
  if (base === "/admin") return pathname === "/admin";
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function groupContainsActive(pathname: string, group: AdminNavGroup): boolean {
  return group.items.some((item) => isNavItemActive(pathname, item.href));
}