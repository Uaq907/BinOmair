import { redirect } from "next/navigation";
import { getSession, canEditFamily } from "@/lib/auth";
import BulkPersonUpload from "@/components/BulkPersonUpload";

export const dynamic = "force-dynamic";

export default async function BulkUploadPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!canEditFamily(session.role)) {
    return (
      <p className="text-red-600">ليس لديك صلاحية استيراد/تصدير. تواصل مع المشرف.</p>
    );
  }

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">الاستيراد والتصدير (Excel)</h1>
      <p className="mb-6 text-sm text-gray-600">
        استيراد وتصدير الأفراد بملفات <strong>Excel (.xlsx)</strong> فقط — إضافة آمنة دون حذف
        البيانات الحالية.
      </p>
      <BulkPersonUpload />
    </div>
  );
}