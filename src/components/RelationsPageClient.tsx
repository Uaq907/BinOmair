"use client";

import { useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import RelationsGraphPanel from "@/components/RelationsGraphPanel";
import PersonSearchCombobox from "@/components/PersonSearchCombobox";

type Props = {
  treeRoot: D3TreeNode;
  canEdit: boolean;
};

function TreeOptions({
  root,
  depth,
  maxDepth,
}: {
  root: D3TreeNode;
  depth: number;
  maxDepth: number;
}) {
  if (depth > maxDepth) return null;
  return (
    <>
      <option value={root.id}>{`${"—".repeat(depth)} ${root.name}`}</option>
      {(root.children ?? []).map((c) => (
        <TreeOptions key={c.id} root={c} depth={depth + 1} maxDepth={maxDepth} />
      ))}
    </>
  );
}

export default function RelationsPageClient({ treeRoot, canEdit }: Props) {
  const [personId, setPersonId] = useState(treeRoot.id);
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-xl border bg-white p-4">
        <h2 className="font-semibold">اختر شخصاً</h2>
        <PersonSearchCombobox
          placeholder="ابحث عن عمر أو أي اسم…"
          onPick={(h) => setPersonId(h.id)}
        />
        <p className="text-xs text-gray-500">أو من القائمة:</p>
        <select
          className="w-full rounded border px-2 py-2 text-sm"
          value={personId}
          onChange={(e) => setPersonId(e.target.value)}
        >
          <TreeOptions root={treeRoot} depth={0} maxDepth={12} />
        </select>
        {canEdit && (
          <p className="text-xs text-emerald-800">
            أنت مشرف — يمكنك التعديل والإضافة في اللوحة اليمنى بعد اختيار الشخص.
          </p>
        )}
      </div>
      <RelationsGraphPanel
        personId={personId}
        onNavigate={(id) => {
          setPersonId(id);
          setReloadKey((k) => k + 1);
        }}
        reloadKey={reloadKey}
      />
    </div>
  );
}