"use client";

import { useState } from "react";
import { TREE_LAYOUT_OPTIONS } from "@/lib/tree-layout-styles";

type Settings = {
  showMalePhotosPublic: boolean;
  showPhonesPublic: boolean;
  siteTitle: string;
  treeLayoutStyle: string;
  publicTreeLayout: string;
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
    setMsg(res.ok ? "تم الحفظ. حدّث صفحة الشجرة لرؤية الشكل الجديد." : "فشل الحفظ.");
  };

  const backup = async () => {
    setMsg("");
    const res = await fetch("/api/backup", { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMsg((data as { error?: string }).error ?? "فشل النسخ الاحتياطي");
      return;
    }
    const blob = await res.blob();
    const cd = res.headers.get("Content-Disposition");
    const match = cd?.match(/filename="?([^";]+)"?/i);
    const filename = match?.[1] ?? "binomair-backup.xlsx";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg("تم تنزيل النسخة الاحتياطية (Excel .xlsx) وتحديث تاريخ آخر نسخة.");
  };

  const selectedLayout = TREE_LAYOUT_OPTIONS.find((o) => o.value === form.treeLayoutStyle);

  return (
    <div className="max-w-lg space-y-6 rounded-xl border bg-white p-6">
      <section id="general" className="scroll-mt-24 space-y-4">
        <h2 className="text-base font-bold text-[#14243d]">الإعدادات العامة</h2>
      <label className="block text-sm">
        عنوان الموقع
        <input
          className="mt-1 w-full rounded border px-2 py-2"
          value={form.siteTitle}
          onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
        />
      </label>
      </section>

      <section id="tree" className="scroll-mt-24 space-y-4 border-t pt-4">
      <h2 className="text-base font-bold text-[#14243d]">إعدادات الشجرة</h2>
      <fieldset className="block text-sm">
        <legend className="mb-2 font-semibold text-gray-800">شكل الشجرة — لوحة الإدارة (افتراضي)</legend>
        <select
          className="w-full rounded border px-2 py-2"
          value={form.treeLayoutStyle}
          onChange={(e) => setForm({ ...form, treeLayoutStyle: e.target.value })}
        >
          {TREE_LAYOUT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {selectedLayout && (
          <p className="mt-2 text-xs leading-relaxed text-gray-600">{selectedLayout.description}</p>
        )}
      </fieldset>

      <fieldset className="block text-sm">
        <legend className="mb-2 font-semibold text-gray-800">شكل الشجرة — العرض العام والطباعة</legend>
        <select
          className="w-full rounded border px-2 py-2"
          value={form.publicTreeLayout}
          onChange={(e) => setForm({ ...form, publicTreeLayout: e.target.value })}
        >
          {TREE_LAYOUT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </fieldset>
      </section>

      <section id="privacy" className="scroll-mt-24 space-y-3 border-t pt-4">
      <h2 className="text-base font-bold text-[#14243d]">إعدادات الخصوصية</h2>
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
      </section>

      <section id="backup" className="scroll-mt-24 space-y-3 border-t pt-4">
        <h2 className="text-base font-bold text-[#14243d]">النسخ الاحتياطي</h2>
        <p className="text-xs text-gray-600">
          يصدّر ملف Excel متعدد الأوراق (الأفراد، الزواج، المستخدمون، الإعدادات). الاسترجاع
          الجزئي للسجلات يتم من{" "}
          <a href="/admin/audit" className="text-blue-700 underline">
            سجل التعديلات
          </a>
          .
        </p>
        <button type="button" onClick={() => void backup()} className="rounded border border-[#c9a227] px-4 py-2 text-[#14243d]">
          نسخ احتياطي Excel (.xlsx)
        </button>
      </section>

      <div className="flex gap-2 border-t pt-4">
        <button type="button" onClick={save} className="rounded bg-[#1a2f4d] px-4 py-2 text-white">
          حفظ الإعدادات
        </button>
      </div>
      {msg && <p className="text-sm text-green-700">{msg}</p>}
    </div>
  );
}