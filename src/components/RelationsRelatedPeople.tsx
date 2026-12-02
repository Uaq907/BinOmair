"use client";

import { useState } from "react";
import RelationsPersonEditInline from "@/components/RelationsPersonEditInline";

export type RelatedPerson = {
  id: string;
  rel: string;
  firstName: string;
  fullName: string;
  inLineageTree: boolean;
  gender: string;
};

type Props = {
  people: RelatedPerson[];
  canEditGlobal: boolean;
  onRefresh: () => void;
  onOpenPerson: (id: string) => void;
};

export default function RelationsRelatedPeople({
  people,
  canEditGlobal,
  onRefresh,
  onOpenPerson,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMeta, setEditMeta] = useState<{
    firstName: string;
    fatherNameText: string | null;
    hasFatherInTree: boolean;
    canEdit: boolean;
  } | null>(null);

  const startEdit = async (id: string) => {
    const res = await fetch(`/api/relations/${id}`);
    const d = await res.json();
    if (!res.ok) return;
    setEditingId(id);
    setEditMeta({
      firstName: d.firstName,
      fatherNameText: d.fatherNameText,
      hasFatherInTree: Boolean(d.fatherId),
      canEdit: Boolean(d.canEditThisPerson ?? d.canEdit),
    });
  };

  if (!people.length) {
    return <p className="text-sm text-gray-500">لا علاقات مسجّلة بعد.</p>;
  }

  return (
    <ul className="space-y-2">
      {people.map((p) => (
        <li key={`${p.rel}-${p.id}`} className="rounded-lg border bg-white px-3 py-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#c9a227]">{p.rel}</span>
              <p className="text-sm font-medium text-[#14243d]">{p.fullName}</p>
              <p className="text-xs text-gray-500">{p.firstName}</p>
              {!p.inLineageTree && (
                <span className="text-[10px] text-amber-800">(خارج شجرة النسب — علاقات/ملف فقط)</span>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                className="text-xs text-blue-700 underline"
                onClick={() => onOpenPerson(p.id)}
              >
                عرض
              </button>
              {canEditGlobal && (
                <button
                  type="button"
                  className="rounded border border-[#c9a227]/50 px-2 py-0.5 text-xs"
                  onClick={() => void startEdit(p.id)}
                >
                  تعديل
                </button>
              )}
            </div>
          </div>
          {editingId === p.id && editMeta && (
            <RelationsPersonEditInline
              personId={p.id}
              initialFirstName={editMeta.firstName}
              initialFatherText={editMeta.fatherNameText}
              hasFatherInTree={editMeta.hasFatherInTree}
              canEdit={editMeta.canEdit && canEditGlobal}
              onCancel={() => {
                setEditingId(null);
                setEditMeta(null);
              }}
              onSaved={() => {
                setEditingId(null);
                setEditMeta(null);
                onRefresh();
              }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}