"use client";

import { useCallback, useEffect, useState } from "react";

export type CascadeChild = {
  id: string;
  name: string;
  pathKey: string;
  childCount: number;
};

type Props = {
  rootId: string;
  rootName: string;
  /** سلسلة المعرفات: [الجذر، ابن، حفيد، …] */
  chain: string[];
  onChainChange: (chain: string[]) => void;
  /** زيادة القيمة لإعادة جلب أبناء الأباء في المسار */
  reloadSignal?: number;
};

export default function RelationsCascadeSelect({
  rootId,
  rootName,
  chain,
  onChainChange,
  reloadSignal = 0,
}: Props) {
  const [childrenByParent, setChildrenByParent] = useState<Record<string, CascadeChild[]>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [fetchErr, setFetchErr] = useState<string | null>(null);
  const [activeFullName, setActiveFullName] = useState<string | null>(null);
  const [activePathKey, setActivePathKey] = useState<string | null>(null);

  const fetchChildren = useCallback(async (parentId: string, bustCache = false) => {
    setLoading((m) => ({ ...m, [parentId]: true }));
    setFetchErr(null);
    try {
      const res = await fetch(`/api/tree/children/${parentId}`, {
        cache: bustCache ? "no-store" : "default",
      });
      const json = (await res.json()) as { children?: CascadeChild[]; error?: string };
      if (!res.ok) {
        setFetchErr(json.error ?? "تعذر جلب الأبناء");
        return;
      }
      const list = (json.children ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        pathKey: c.pathKey ?? c.name,
        childCount: c.childCount ?? 0,
      }));
      setChildrenByParent((prev) => ({ ...prev, [parentId]: list }));
    } catch {
      setFetchErr("فشل الاتصال عند جلب الأبناء");
    } finally {
      setLoading((m) => ({ ...m, [parentId]: false }));
    }
  }, []);

  const parentsToLoad = [rootId, ...chain.slice(1)];

  useEffect(() => {
    const bust = reloadSignal > 0;
    const keepParents = new Set([rootId, ...chain.slice(0, -1), chain[chain.length - 1]!]);
    setChildrenByParent((prev) => {
      const next: Record<string, CascadeChild[]> = {};
      for (const k of Object.keys(prev)) {
        if (keepParents.has(k)) next[k] = prev[k]!;
      }
      return next;
    });
    for (const pid of parentsToLoad) {
      void fetchChildren(pid, bust);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootId, chain.join("|"), reloadSignal, fetchChildren]);

  useEffect(() => {
    const active = chain[chain.length - 1] ?? rootId;
    fetch(`/api/relations/${active}`)
      .then((r) => r.json())
      .then((d: { patronymicTree?: { fullName: string; pathKey: string } }) => {
        setActiveFullName(d.patronymicTree?.fullName ?? rootName);
        setActivePathKey(d.patronymicTree?.pathKey ?? rootName);
      })
      .catch(() => {
        setActiveFullName(rootName);
        setActivePathKey(rootName);
      });
  }, [chain, rootId, rootName, reloadSignal]);

  const onSelectAtLevel = (level: number, childId: string) => {
    if (!childId) {
      onChainChange(chain.slice(0, level));
      return;
    }
    const next = [...chain.slice(0, level), childId];
    onChainChange(next);
  };

  const activeId = chain[chain.length - 1] ?? rootId;
  const activeParentId = chain[chain.length - 1] ?? rootId;

  return (
    <section className="rounded-xl border border-[#c9a227]/40 bg-white p-4 shadow-sm" dir="rtl">
      <h2 className="mb-3 text-base font-bold text-[#14243d]">اختيار الشخص بالتسلسل</h2>
      <p className="mb-4 text-xs text-gray-600">
        كل قائمة تُحمَّل بأبناء الأب المحدد (حسب المعرف). الشخص العامل عليه هو آخر اختيار في
        السلسلة.
      </p>

      <div className="space-y-3">
        <CascadeSelectRow
          levelLabel="الجذر"
          value={rootId}
          options={[{ id: rootId, label: rootName, pathKey: rootName }]}
          disabled
          onChange={() => {}}
        />

        {chain.map((selectedId, idx) => {
          if (idx === 0) return null;
          const parentId = chain[idx - 1]!;
          const options = childrenByParent[parentId] ?? [];
          return (
            <CascadeSelectRow
              key={`level-${idx}-${parentId}`}
              levelLabel={`الجيل ${idx + 1} — أبناء ${labelForId(parentId, rootId, rootName, childrenByParent)}`}
              value={selectedId}
              options={options.map((c) => ({
                id: c.id,
                label: c.name,
                pathKey: c.pathKey,
              }))}
              loading={Boolean(loading[parentId])}
              onChange={(id) => onSelectAtLevel(idx, id)}
            />
          );
        })}

        {chain.length >= 1 && (() => {
          const nextOptions = childrenByParent[activeParentId] ?? [];
          const nextLoading = Boolean(loading[activeParentId]);
          if (!nextLoading && nextOptions.length === 0) {
            return (
              <p className="text-xs text-gray-500">
                لا أبناء مسجّلون تحت{" "}
                <strong>{labelForId(activeParentId, rootId, rootName, childrenByParent, chain)}</strong> في
                شجرة النسب — يمكنك إضافة أبناء من اللوحة أدناه.
              </p>
            );
          }
          return (
            <CascadeSelectRow
              key={`next-${activeParentId}-${chain.length}`}
              levelLabel={`الجيل ${chain.length + 1} — أبناء ${labelForId(activeParentId, rootId, rootName, childrenByParent, chain)}`}
              value=""
              options={nextOptions.map((c) => ({
                id: c.id,
                label: c.name,
                pathKey: c.pathKey,
              }))}
              loading={nextLoading}
              placeholder="— اختر للمتابعة (اختياري) —"
              onChange={(id) => {
                if (!id) return;
                onSelectAtLevel(chain.length, id);
              }}
            />
          );
        })()}
      </div>

      {fetchErr && <p className="mt-2 text-sm text-red-700">{fetchErr}</p>}

      <p className="mt-4 rounded-lg bg-[#f8f4ec] px-3 py-2 text-sm text-[#1a2f4d]">
        <span className="text-xs text-gray-600">الاسم الكامل للمختار:</span>
        <br />
        <strong>{activeFullName ?? "…"}</strong>
        {activePathKey && (
          <span className="mt-1 block text-xs font-normal text-gray-500">{activePathKey}</span>
        )}
      </p>
    </section>
  );
}

function CascadeSelectRow({
  levelLabel,
  value,
  options,
  loading,
  placeholder = "— اختر —",
  disabled,
  onChange,
}: {
  levelLabel: string;
  value: string;
  options: { id: string; label: string; pathKey: string }[];
  loading?: boolean;
  placeholder?: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-semibold text-[#6b5c4a]">{levelLabel}</span>
      <select
        className="w-full rounded-lg border border-[#c9baa8] bg-[#faf8f4] px-3 py-2 text-sm disabled:opacity-70"
        value={value}
        disabled={disabled || loading}
        onChange={(e) => onChange(e.target.value)}
      >
        {!disabled && <option value="">{loading ? "جاري التحميل…" : placeholder}</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id} title={o.pathKey}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function labelForId(
  id: string,
  rootId: string,
  rootName: string,
  cache: Record<string, CascadeChild[]>,
  chain?: string[],
): string {
  if (id === rootId) return rootName;
  if (chain) {
    for (let i = 1; i < chain.length; i++) {
      if (chain[i] === id) {
        const parentId = chain[i - 1]!;
        const hit = cache[parentId]?.find((c) => c.id === id);
        if (hit) return hit.name;
      }
    }
  }
  for (const list of Object.values(cache)) {
    const hit = list.find((c) => c.id === id);
    if (hit) return hit.name;
  }
  return id.slice(0, 8);
}