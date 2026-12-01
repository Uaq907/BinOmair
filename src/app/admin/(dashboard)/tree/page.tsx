import Link from "next/link";

export default function AdminTreePage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">شجرة العائلة</h1>
      <p className="mb-4 text-gray-600">الشجرة التفاعلية معروضة في الصفحة الرئيسية للزوار.</p>
      <Link href="/" className="rounded-lg bg-blue-600 px-4 py-2 text-white">
        فتح الشجرة
      </Link>
    </div>
  );
}