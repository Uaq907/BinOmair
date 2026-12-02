"use client";

import { useEffect, useState } from "react";
export type RelationsPayload = {
  personId: string;
  firstName: string;
  gender: string;
  fatherNameText: string | null;
  fatherId: string | null;
  canEdit?: boolean;
  canEditThisPerson?: boolean;
  inLineageWarning?: string | null;
  relatedPeople?: {
    id: string;
    rel: string;
    firstName: string;
    fullName: string;
    inLineageTree: boolean;
    gender: string;
  }[];
  patronymicTree: { pathKey: string; fullName: string };
  spouses: {
    id: string;
    firstName: string;
    fullName: string;
    fatherNameText: string | null;
    external: boolean;
  }[];
  childrenAsFather: {
    id: string;
    firstName: string;
    gender: string;
    mother: { id: string; firstName: string } | null;
  }[];
  childrenAsMother: { id: string; firstName: string; gender: string; fatherId: string | null }[];
};

type Props = {
  personId: string;
  onNavigate: (id: string) => void;
  reloadKey?: number;
  /** عرض فقط دون لوحة التعديل القديمة */
  viewOnly?: boolean;
};

export default function RelationsGraphPanel({
  personId,
  onNavigate,
  reloadKey = 0,
  viewOnly = false,
}: Props) {
  const [data, setData] = useState<RelationsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch(`/api/relations/${personId}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, reloadKey]);

  if (loading) return <p className="text-sm">جاري تحميل العلاقات…</p>;
  if (!data) return <p className="text-sm text-red-700">تعذر التحميل</p>;

  return (
    <div className="space-y-4 text-sm" dir="rtl">
      {!viewOnly && (
        <section className="rounded-lg border bg-white p-3">
          <h3 className="font-bold text-[#14243d]">شجرة النسب (الأباء)</h3>
          <p className="mt-1 text-xs text-gray-600">{data.patronymicTree.fullName}</p>
          <p className="text-[10px] text-gray-500">{data.patronymicTree.pathKey}</p>
        </section>
      )}

      <section className="rounded-lg border bg-white p-3">
        <h3 className="font-bold">الزواج</h3>
        <ul className="mt-2 space-y-1">
          {data.spouses.map((s) => (
            <li key={s.id}>
              <button type="button" className="text-blue-700 underline" onClick={() => onNavigate(s.id)}>
                {s.fullName || s.firstName}
              </button>
              {s.external && <span className="text-xs text-gray-500"> (خارج العائلة)</span>}
            </li>
          ))}
          {!data.spouses.length && <li className="text-gray-500">—</li>}
        </ul>
      </section>

      <section className="rounded-lg border bg-white p-3">
        <h3 className="font-bold">الأبناء (ربط الأم)</h3>
        <ul className="mt-2 space-y-1">
          {data.childrenAsFather.map((c) => (
            <li key={c.id}>
              <button type="button" className="text-blue-700 underline" onClick={() => onNavigate(c.id)}>
                {c.firstName}
              </button>
              {c.mother && (
                <span className="text-xs text-gray-600"> — الأم: {c.mother.firstName}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

    </div>
  );
}