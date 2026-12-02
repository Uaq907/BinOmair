"use client";

import { useState } from "react";

export default function GedcomImportPanel() {
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const upload = async (file: File) => {
    setBusy(true);
    setMsg("");
    setErr("");
    setFileName(file.name);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/gedcom/import", { method: "POST", body: form });
      const raw = await res.text();
      let data: { error?: string; created?: number; skippedExisting?: number; skippedNoPath?: number } =
        {};
      try {
        data = JSON.parse(raw) as typeof data;
      } catch {
        setErr("استجابة غير متوقعة من الخادم — حاول لاحقاً");
        return;
      }
      if (!res.ok) {
        setErr(data.error ?? "فشل الاستيراد");
        return;
      }
      setMsg(
        `تم: أُضيف ${data.created ?? 0} — موجود مسبقاً ${data.skippedExisting ?? 0} — بدون مسار ${data.skippedNoPath ?? 0}`,
      );
    } catch {
      setErr("فشل الاتصال — تحقق من الشبكة");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 max-w-lg rounded-xl border bg-white p-6" dir="rtl">
      <h2 className="mb-2 text-lg font-bold">استيراد GEDCOM 7</h2>
      <p className="mb-4 text-sm text-gray-600">
        إضافة فقط — لا يحذف ولا يدمج أشخاصاً. يعتمد على ملاحظة PATH في الملف لمطابقة النسب.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".ged,.txt,text/plain"
          disabled={busy}
          className="max-w-full text-sm"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
        {busy && (
          <span className="inline-flex items-center gap-2 text-sm text-[#1a2f4d]">
            <span
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent"
              aria-hidden
            />
            جاري الاستيراد{fileName ? ` — ${fileName}` : "…"}
          </span>
        )}
      </div>
      {msg && <p className="mt-3 text-sm text-green-700">{msg}</p>}
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
    </div>
  );
}