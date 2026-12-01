"use client";

import { useState } from "react";

type Settings = {
  showMalePhotosPublic: boolean;
  showPhonesPublic: boolean;
  siteTitle: string;
};

export default function SettingsForm({ initial }: { initial: Settings }) {
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState("");

  const save = async () => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setMsg(res.ok ? "تم الحفظ." : "فشل الحفظ.");
  };

  const backup = async () => {
    const res = await fetch("/api/backup", { method: "POST" });
    if (res.ok) setMsg("تم تسجيل نسخة احتياطية (تصدير JSON).");
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "binomair-backup.json";
    a.click();
  };

  return (
    <div className="max-w-lg space-y-4 rounded-xl border bg-white p-6">
      <label className="block text-sm">
        عنوان الموقع
        <input
          className="mt-1 w-full rounded border px-2 py-2"
          value={form.siteTitle}
          onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.showMalePhotosPublic}
          onChange={(e) => setForm({ ...form, showMalePhotosPublic: e.target.checked })}
        />
        إظهار صور الذكور للزوار
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.showPhonesPublic}
          onChange={(e) => setForm({ ...form, showPhonesPublic: e.target.checked })}
        />
        إظهار أرقام الهواتف للزوار
      </label>
      <div className="flex gap-2">
        <button type="button" onClick={save} className="rounded bg-blue-600 px-4 py-2 text-white">
          حفظ الإعدادات
        </button>
        <button type="button" onClick={backup} className="rounded border px-4 py-2">
          نسخ احتياطي JSON
        </button>
      </div>
      {msg && <p className="text-sm text-green-700">{msg}</p>}
    </div>
  );
}