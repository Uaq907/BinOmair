"use client";

import { useState } from "react";

export default function GedcomImportPanel() {
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    setMsg("");
    setErr("");
    const form = new FormData();
    form.set("file", file);
    try {
      const res = await fetch("/api/gedcom/import", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "فشل الاستيراد");
        return;
      }
      setMsg(
        `تم: أُضيف ${data.created} — موجود مسبقاً ${data.skippedExisting} — بدون مسار ${data.skippedNoPath}`,
      );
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
      <input
        type="file"
        accept=".ged,.txt,text/plain"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
      {msg && <p className="mt-3 text-sm text-green-700">{msg}</p>}
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
    </div>
  );
}