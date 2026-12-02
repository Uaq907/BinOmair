"use client";

import { useMemo } from "react";
import type { D3TreeNode } from "@/lib/tree";
import { findNodeInTree } from "@/lib/tree-lazy";

type Props = {
  treeRoot: D3TreeNode;
  pathIds: string[];
  onPathChange: (ids: string[]) => void;
  onConfirmPerson: (id: string) => void;
  confirmLabel?: string;
};

export default function RelationsDrilldownPicker({
  treeRoot,
  pathIds,
  onPathChange,
  onConfirmPerson,
  confirmLabel = "اختيار هذا الشخص للعمل عليه",
}: Props) {
  const current = useMemo(() => {
    if (!pathIds.length) return treeRoot;
    const last = pathIds[pathIds.length - 1]!;
    return findNodeInTree(treeRoot, last) ?? treeRoot;
  }, [pathIds, treeRoot]);

  const breadcrumb = useMemo(() => {
    const parts: { id: string; name: string }[] = [{ id: treeRoot.id, name: treeRoot.name }];
    for (const id of pathIds) {
      const n = findNodeInTree(treeRoot, id);
      if (n) parts.push({ id: n.id, name: n.name });
    }
    return parts;
  }, [pathIds, treeRoot]);

  const children = [...(current.children ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, "ar"),
  );

  const goTo = (index: number) => {
    if (index === 0) onPathChange([]);
    else onPathChange(pathIds.slice(0, index));
  };

  const enterChild = (id: string) => onPathChange([...pathIds, id]);

  return (
    <div className="rounded-xl border bg-white p-4" dir="rtl">
      <h2 className="mb-2 font-semibold text-[#14243d]">الوصول بالتسلسل (أب ← ابن ← …)</h2>
      <nav className="mb-3 flex flex-wrap gap-1 text-xs text-[#6b5c4a]">
        {breadcrumb.map((b, i) => (
          <span key={b.id} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden>›</span>}
            <button type="button" className="text-blue-700 underline" onClick={() => goTo(i)}>
              {b.name}
            </button>
          </span>
        ))}
      </nav>

      <p className="mb-2 text-sm font-medium">{current.name}</p>
      <button
        type="button"
        className="mb-3 w-full rounded-lg bg-[#1a2f4d] px-3 py-2 text-sm text-white"
        onClick={() => onConfirmPerson(current.id)}
      >
        {confirmLabel}
      </button>

      {children.length > 0 ? (
        <>
          <p className="mb-2 text-xs text-gray-600">الأبناء — اختر للنزول مستوى:</p>
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {children.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-[#f8f4ec]"
                  onClick={() => enterChild(c.id)}
                >
                  <span>{c.name}</span>
                  <span className="text-xs text-gray-500">
                    {(c.children?.length ?? 0) > 0 ? "↓ فرع" : "—"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-xs text-gray-500">لا يوجد أبناء أدناه في شجرة النسب.</p>
      )}
    </div>
  );
}