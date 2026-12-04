import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Amiri, Cairo, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "600", "700"],
  variable: "--font-arabic",
});

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["700"],
  variable: "--font-title",
});

/** خط الشجرة — أوضح ومقارب للمخطط المرجعي */
const cairo = Cairo({
  subsets: ["arabic"],
  weight: ["600", "700", "800"],
  variable: "--font-tree",
});

export const metadata: Metadata = {
  title: "شجرة عائلة بن عمير آل علي",
  description: "شجرة عائلة تفاعلية — بن عمير آل علي",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14243d",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${notoArabic.variable} ${amiri.variable} ${cairo.variable} h-full`}>
      <body className="min-h-full bg-[#faf8f5] font-[family-name:var(--font-arabic)] text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}