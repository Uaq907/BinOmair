"use client";

import { useEffect, useState } from "react";

type Props = {
  personId: string;
  initialFirstName: string;
  initialFatherText: string | null;
  hasFatherInTree: boolean;
  canEdit: boolean;
  onSaved: (firstName: string) => void;
  onCancel: () => void;
};

export default function RelationsPersonEditInline({
  personId,
  initialFirstName,
  initialFatherText,
  hasFatherInTree,
  canEdit,
  onSaved,
  onCancel,
}: Props) {
  const [firstName, setFirstName] = useState(initialFirstName);
  const [fatherNameText, setFatherNameText] = useState(initialFatherText ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setFirstName(initialFirstName);
    setFatherNameText(initialFatherText ?? "");
  }, [initialFirstName, initialFatherText, personId]);

  const save = async () => {
    if (!canEdit) {
      setErr("لا تملك صلاحية تعديل هذا الشخص");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const body: Record<string, string | null> = { firstName: firstName.trim() };
      if (!hasFatherInTree) {
        body.fatherNameText = fatherNameText.trim() || null;
      }
      const res = await fetch(`/api/persons/${personId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(json.error ?? "فشل الحفظ");
        return;
      }
      onSaved(firstName.trim());
    } catch {
      setErr("فشل الاتصال");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 rounded-lg border border-[#c9a227]/40 bg-[#faf8f4] p-3 text-sm">
      <label className="block">
        الاسم الأول
        <input
          className="mt-1 w-full rounded border px-2 py-1.5"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          disabled={!canEdit || busy}
        />
      </label>
      {!hasFatherInTree && (
        <label className="mt-2 block">
          اسم الأب (نص — خارج شجرة النسب)
          <input
            className="mt-1 w-full rounded border px-2 py-1.5"
            value={fatherNameText}
            onChange={(e) => setFatherNameText(e.target.value)}
            disabled={!canEdit || busy}
          />
        </label>
      )}
      {hasFatherInTree && (
        <p className="mt-2 text-xs text-gray-600">
          أسماء الأحفاد تُحدَّث تلقائياً عند تغيير اسم الأب أو الجد (مسار النسب يُعاد بناؤه).
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy || !canEdit || !firstName.trim()}
          onClick={() => void save()}
          className="rounded bg-[#1a2f4d] px-3 py-1.5 text-white disabled:opacity-50"
        >
          {busy ? "جاري الحفظ…" : "حفظ"}
        </button>
        <button type="button" onClick={onCancel} className="rounded border px-3 py-1.5">
          إلغاء
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
    </div>
  );
}