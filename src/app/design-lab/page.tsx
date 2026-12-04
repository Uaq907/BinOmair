import DesignLabPageClient from "@/components/DesignLabPageClient";

/** صفحة تجريبية — لا تُعرض على الإنتاج للزوار الافتراضيين */
export const dynamic = "force-static";

export const metadata = {
  title: "مختبر تصميم الشجرة — معاينة",
  robots: { index: false, follow: false },
};

export default function DesignLabPage() {
  return <DesignLabPageClient />;
}