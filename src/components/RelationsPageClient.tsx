"use client";

import { useMemo, useState } from "react";
import type { D3TreeNode } from "@/lib/tree";
import RelationsCascadeSelect from "@/components/RelationsCascadeSelect";
import RelationsPersonHub from "@/components/RelationsPersonHub";

type Props = {
  treeRoot: D3TreeNode;
  canEdit: boolean;
};

export default function RelationsPageClient({ treeRoot, canEdit }: Props) {
  const [chain, setChain] = useState<string[]>([treeRoot.id]);
  const [reloadKey, setReloadKey] = useState(0);
  const [childrenReload, setChildrenReload] = useState(0);

  const activePersonId = useMemo(() => chain[chain.length - 1] ?? treeRoot.id, [chain, treeRoot.id]);

  const bumpReload = () => {
    setReloadKey((k) => k + 1);
    setChildrenReload((c) => c + 1);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <RelationsCascadeSelect
        rootId={treeRoot.id}
        rootName={treeRoot.name}
        chain={chain}
        onChainChange={setChain}
        reloadSignal={childrenReload}
      />

      <RelationsPersonHub
        personId={activePersonId}
        canEdit={canEdit}
        reloadKey={reloadKey}
        onReload={bumpReload}
        onPersonChange={(id) => {
          if (id === treeRoot.id) {
            setChain([treeRoot.id]);
          } else {
            setChain((prev) => {
              const i = prev.indexOf(id);
              if (i >= 0) return prev.slice(0, i + 1);
              return [...prev, id];
            });
          }
          bumpReload();
        }}
      />
    </div>
  );
}