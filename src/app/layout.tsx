import type { Metadata } from "next";
import { Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "600", "700"],
  variable: "--font-arabic",
});

export const metadata: Metadata = {
  title: "شجرة عائلة بن عمير آل علي",
  description: "شجرة عائلة تفاعلية — بن عمير آل علي",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${notoArabic.variable} h-full`}>
      <body className="min-h-full bg-[#faf8f5] font-[family-name:var(--font-arabic)] text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}