"use client";

import { useEffect, useState } from "react";
import PersonSearchCombobox from "@/components/PersonSearchCombobox";
import type { CascadeChild } from "@/components/RelationsCascadeSelect";

type Props = {
  onPickChild: (childId: string, childName: string) => void;
};

export default function RelationsFatherChildPicker({ onPickChild }: Props) {
  const [fatherId, setFatherId] = useState<string | null>(null);
  const [children, setChildren] = useState<CascadeChild[]>([]);
  const [fatherLabel, setFatherLabel] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!fatherId) {
      setChildren([]);
      return;
    }
    setLoading(true);
    fetch(`/api/tree/children/${fatherId}`)
      .then((r) => r.json())
      .then((json: { children?: CascadeChild[] }) => {
        setChildren(
          (json.children ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            pathKey: c.pathKey ?? c.name,
            childCount: c.childCount ?? 0,
          })),
        );
      })
      .finally(() => setLoading(false));
  }, [fatherId]);

  if (!fatherId) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-gray-600">1) ابحث عن الأب (يُربط بالمعرف — لا بالاسم فقط):</p>
        <PersonSearchCombobox
          gender="MALE"
          placeholder="اسم الأب أو النسب الكامل…"
          onPick={(h) => {
            setFatherId(h.id);
            setFatherLabel(h.label);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">أبناء: {fatherLabel}</p>
        <button type="button" className="text-xs text-blue-700 underline" onClick={() => setFatherId(null)}>
          تغيير الأب
        </button>
      </div>
      <p className="text-xs text-gray-600">2) اختر الابن/الابنة من القائمة:</p>
      {loading ? (
        <p className="text-xs text-gray-500">جاري التحميل…</p>
      ) : children.length ? (
        <select
          className="w-full rounded-lg border px-3 py-2 text-sm"
          defaultValue=""
          onChange={(e) => {
            const id = e.target.value;
            if (!id) return;
            const c = children.find((x) => x.id === id);
            onPickChild(id, c?.name ?? id);
            e.target.value = "";
          }}
        >
          <option value="">— اختر —</option>
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.pathKey}
            </option>
          ))}
        </select>
      ) : (
        <p className="text-xs text-amber-800">لا أبناء مسجّلون لهذا الأب — جرّب البحث بالاسم الكامل.</p>
      )}
    </div>
  );
}