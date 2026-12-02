"use client";

import { useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import RelationsDrilldownPicker from "@/components/RelationsDrilldownPicker";
import RelationsPersonHub from "@/components/RelationsPersonHub";

type Props = {
  treeRoot: D3TreeNode;
  canEdit: boolean;
};

export default function RelationsPageClient({ treeRoot, canEdit }: Props) {
  const [pathIds, setPathIds] = useState<string[]>([]);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const bumpReload = () => setReloadKey((k) => k + 1);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <RelationsDrilldownPicker
        treeRoot={treeRoot}
        pathIds={pathIds}
        onPathChange={setPathIds}
        onConfirmPerson={(id) => {
          setActivePersonId(id);
        }}
      />

      <div>
        {!activePersonId ? (
          <p className="rounded-xl border bg-white p-6 text-center text-sm text-gray-600">
            انزل بالتسلسل من الأب إلى الابن، ثم اضغط «اختيار هذا الشخص للعمل عليه».
          </p>
        ) : (
          <RelationsPersonHub
            personId={activePersonId}
            treeRoot={treeRoot}
            canEdit={canEdit}
            reloadKey={reloadKey}
            onReload={bumpReload}
            onPersonChange={(id) => {
              setActivePersonId(id);
              bumpReload();
            }}
          />
        )}
      </div>
    </div>
  );
}