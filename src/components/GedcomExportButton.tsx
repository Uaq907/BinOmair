"use client";

import { useState } from "react";

type Props = {
  /** تصدير عام دون تسجيل (قراءة فقط) */
  publicExport?: boolean;
};

export default function GedcomExportButton({ publicExport = false }: Props) {
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState("");

  const download = async () => {
    setExporting(true);
    setErr("");
    try {
      const url = publicExport ? "/api/gedcom/export?public=1" : "/api/gedcom/export";
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) {
        let message = "تعذر تجهيز ملف GEDCOM";
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          /* ليس JSON */
        }
        setErr(message);
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition");
      const match = cd?.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] ?? "binomair-family.ged";
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      a.rel = "noopener";
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setErr("فشل الاتصال — تحقق من الشبكة وحاول مجدداً");
    } finally {
      setExporting(false);
    }
  };

  return (
    <span className="relative flex shrink-0 flex-col items-start">
      <button
        type="button"
        title="تصدير GEDCOM 7"
        disabled={exporting}
        onClick={() => void download()}
        className="flex shrink-0 items-center rounded-lg border border-[#c9baa8] px-2.5 py-2 text-xs font-semibold text-[#3d3428] disabled:opacity-60 md:text-sm"
        style={{
          background: "linear-gradient(180deg, #faf8f4 0%, #ebe4d8 55%, #e2d9cc 100%)",
        }}
      >
        {exporting ? "GEDCOM…" : "GEDCOM"}
      </button>
      {exporting && (
        <span className="absolute -bottom-5 right-0 whitespace-nowrap text-[10px] text-[#6b5c4a]">
          جاري التحميل…
        </span>
      )}
      {err && (
        <span className="mt-1 max-w-[10rem] text-[10px] leading-tight text-red-700" role="alert">
          {err}
        </span>
      )}
    </span>
  );
}