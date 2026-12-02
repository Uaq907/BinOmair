"use client";

import { useMemo, useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import { findNodeInTree } from "@/lib/tree-lazy";

type BranchKey = "محمد" | "علي" | "خليفة";

const BRANCHES: BranchKey[] = ["محمد", "علي", "خليفة"];

type Props = {
  treeRoot: D3TreeNode;
  open: boolean;
  onClose: () => void;
  onSelectPerson: (id: string) => void;
};

export default function BranchAddWizard({
  treeRoot,
  open,
  onClose,
  onSelectPerson,
}: Props) {
  const [stack, setStack] = useState<string[]>([]);

  const current = useMemo(() => {
    if (!stack.length) return treeRoot;
    const last = stack[stack.length - 1]!;
    return findNodeInTree(treeRoot, last) ?? treeRoot;
  }, [stack, treeRoot]);

  const pickBranch = (name: BranchKey) => {
    const mo = treeRoot.children?.find((c) => c.data.firstName === "محمد");
    if (!mo) return;
    if (name === "محمد") {
      setStack([mo.id]);
      return;
    }
    const child = mo.children?.find((c) => c.data.firstName === name);
    if (child) setStack([child.id]);
  };

  const children = current.children ?? [];
  const breadcrumb = stack
    .map((id) => findNodeInTree(treeRoot, id)?.name ?? id)
    .join(" › ");

  if (!open) return null;

  return (
    <>
      <button type="button" className="fixed inset-0 z-50 bg-black/25" onClick={onClose} aria-label="إغلاق" />
      <div className="fixed right-4 top-24 z-50 w-[min(100vw-2rem,22rem)] rounded-xl border bg-white p-4 shadow-xl" dir="rtl">
        <h3 className="mb-2 text-sm font-bold text-[#14243d]">معالج الإضافة — من أساس العائلة</h3>
        {stack.length === 0 && (
          <span className="text-xs text-[#6b5c4a]">اختر الفرع الرئيسي ثم انزل بالتسلسل.</span>
        )}
        {stack.length > 0 && <p className="text-xs text-[#6b5c4a]">{breadcrumb}</p>}

        <div className="mt-3 flex flex-wrap gap-2">
          {BRANCHES.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => pickBranch(b)}
              className="rounded-lg border border-[#c9a227] px-3 py-1.5 text-xs font-semibold"
            >
              فرع {b}
            </button>
          ))}
        </div>

        <ul className="mt-3 max-h-52 space-y-1 overflow-y-auto text-sm">
          {children.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1.5">
              <span>{c.name}</span>
              <div className="flex gap-1">
                <button type="button" className="text-xs text-blue-700 underline" onClick={() => onSelectPerson(c.id)}>
                  بطاقة
                </button>
                <button type="button" className="text-xs text-emerald-800 underline" onClick={() => setStack([...stack, c.id])}>
                  ↓
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex gap-2">
          {stack.length > 0 && (
            <button type="button" className="flex-1 rounded border py-1.5 text-xs" onClick={() => setStack(stack.slice(0, -1))}>
              رجوع
            </button>
          )}
          {stack.length > 0 && (
            <button
              type="button"
              className="flex-1 rounded bg-[#1a2f4d] py-1.5 text-xs text-white"
              onClick={() => onSelectPerson(stack[stack.length - 1]!)}
            >
              إضافة من هنا
            </button>
          )}
          <button type="button" className="flex-1 rounded border py-1.5 text-xs" onClick={onClose}>
            إغلاق
          </button>
        </div>
      </div>
    </>
  );
}