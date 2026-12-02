"use client";

import { useMemo, useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import { findNodeInTree } from "@/lib/tree-lazy";
import PersonSearchCombobox, { type PersonSearchHit } from "@/components/PersonSearchCombobox";

type Props = {
  treeRoot: D3TreeNode;
  onPickChild: (childId: string, childName: string) => void;
};

export default function RelationsFatherChildPicker({ treeRoot, onPickChild }: Props) {
  const [fatherId, setFatherId] = useState<string | null>(null);

  const fatherNode = useMemo(
    () => (fatherId ? findNodeInTree(treeRoot, fatherId) : null),
    [fatherId, treeRoot],
  );

  const children = useMemo(() => {
    if (!fatherNode?.children?.length) return [];
    return [...fatherNode.children].sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }, [fatherNode]);

  if (!fatherId) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-gray-600">1) ابحث عن الأب أو اختره من النتائج (يُعرض الاسم الكامل):</p>
        <PersonSearchCombobox gender="MALE" placeholder="اسم الأب أو النسب الكامل…" onPick={(h) => setFatherId(h.id)} />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">أبناء: {fatherNode?.name}</p>
        <button type="button" className="text-xs text-blue-700 underline" onClick={() => setFatherId(null)}>
          تغيير الأب
        </button>
      </div>
      <p className="text-xs text-gray-600">2) اختر الابن/الابنة:</p>
      {children.length ? (
        <ul className="max-h-48 space-y-1 overflow-y-auto">
          {children.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="w-full rounded border px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]"
                onClick={() => onPickChild(c.id, c.name)}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-amber-800">
          لا توجد عقد أبناء في الشجرة المُحمّلة تحت هذا الأب — جرّب البحث المباشر بالاسم الكامل.
        </p>
      )}
    </div>
  );
}