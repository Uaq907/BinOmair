"use client";

import { useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import RelationsGraphPanel from "@/components/RelationsGraphPanel";

type Props = {
  treeRoot: D3TreeNode;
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

export default function RelationsPageClient({ treeRoot }: Props) {
  const [personId, setPersonId] = useState(treeRoot.id);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-2 font-semibold">اختر شخصاً</h2>
        <select
          className="w-full rounded border px-2 py-2 text-sm"
          value={personId}
          onChange={(e) => setPersonId(e.target.value)}
        >
          <TreeOptions root={treeRoot} depth={0} maxDepth={6} />
        </select>
      </div>
      <RelationsGraphPanel personId={personId} onNavigate={setPersonId} />
    </div>
  );
}