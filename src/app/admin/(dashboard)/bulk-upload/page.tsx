import { redirect } from "next/navigation";
import { getSession, canEditFamily } from "@/lib/auth";
import BulkPersonUpload from "@/components/BulkPersonUpload";
import GedcomImportPanel from "@/components/GedcomImportPanel";

export const dynamic = "force-dynamic";

export default async function BulkUploadPage() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!canEditFamily(session.role)) {
    return (
      <p className="text-red-600">ليس لديك صلاحية رفع جماعي. تواصل مع المشرف.</p>
    );
  }

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">رفع جماعي للأفراد</h1>
      <p className="mb-6 text-sm text-gray-600">
        أضف عدة أفراد دفعة واحدة عبر ملف CSV. الصفوف خارج نطاق أسرتك تُرسل كطلبات مراجعة للمشرف.
      </p>
      <BulkPersonUpload />
      <GedcomImportPanel />
    </div>
  );
}