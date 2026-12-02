import { canEditFamily, getSession } from "@/lib/auth";
import RelationsPageClient from "@/components/RelationsPageClient";
import { loadPublicTree } from "@/lib/load-tree";

export const dynamic = "force-dynamic";

export default async function RelationsAdminPage() {
  const [session, treeRoot] = await Promise.all([getSession(), loadPublicTree({ lazy: false })]);
  if (!session) return <p className="p-6 text-red-700">يجب تسجيل الدخول</p>;
  if (!treeRoot) return <p className="p-6">لا توجد بيانات</p>;

  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">شجرة العلاقات العائلية</h1>
      <p className="mb-4 text-sm text-gray-600">
        اختر الشخص بالتسلسل (أب ← ابن). الزواج والأمومة منفصلان عن شجرة النسب — الإضافة والتعديل خطوة بخطوة.
      </p>
      <RelationsPageClient treeRoot={treeRoot} canEdit={canEditFamily(session.role)} />
    </div>
  );
}