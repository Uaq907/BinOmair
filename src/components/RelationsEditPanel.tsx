"use client";

import { useEffect, useState } from "react";
import PersonSearchCombobox, { type PersonSearchHit } from "@/components/PersonSearchCombobox";
import type { RelationsPayload } from "@/components/RelationsGraphPanel";

type Props = {
  personId: string;
  data: RelationsPayload;
  onRefresh: () => void;
  onNavigate: (id: string) => void;
};

export default function RelationsEditPanel({ personId, data, onRefresh, onNavigate }: Props) {
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [editName, setEditName] = useState(data.firstName);
  const [editFatherText, setEditFatherText] = useState(data.fatherNameText ?? "");
  const [extSpouse, setExtSpouse] = useState({
    firstName: "",
    fatherNameText: "",
    gender: "FEMALE" as "MALE" | "FEMALE",
  });
  const [childForm, setChildForm] = useState({
    firstName: "",
    gender: "MALE" as "MALE" | "FEMALE",
    motherId: "",
  });
  const [motherPick, setMotherPick] = useState<{ childId: string; motherId: string } | null>(null);

  useEffect(() => {
    setEditName(data.firstName);
    setEditFatherText(data.fatherNameText ?? "");
  }, [data.firstName, data.fatherNameText, personId]);

  const flash = (text: string, isErr = false) => {
    if (isErr) setErr(text);
    else setMsg(text);
    window.setTimeout(() => {
      setMsg("");
      setErr("");
    }, 4000);
  };

  const savePersonName = async () => {
    const res = await fetch(`/api/persons/${personId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: editName.trim(),
        fatherNameText: editFatherText.trim() || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error ?? "فشل الحفظ", true);
      return;
    }
    flash("تم حفظ الاسم");
    onRefresh();
  };

  const linkSpouseFromFamily = async (hit: PersonSearchHit) => {
    const husbandId = data.gender === "MALE" ? personId : hit.id;
    const wifeId = data.gender === "MALE" ? hit.id : personId;
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "link_spouse", husbandId, wifeId }),
    });
    if (!res.ok) {
      flash((await res.json()).error ?? "فشل الربط", true);
      return;
    }
    flash("تم ربط الزوج/ة");
    onRefresh();
  };

  const createExternalSpouse = async () => {
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_spouse_external",
        spouseOfId: personId,
        firstName: extSpouse.firstName,
        fatherNameText: extSpouse.fatherNameText,
        gender: extSpouse.gender,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error ?? "فشل الإضافة", true);
      return;
    }
    flash("تمت إضافة زوج/ة خارجية");
    setExtSpouse({ firstName: "", fatherNameText: "", gender: "FEMALE" });
    onRefresh();
  };

  const resolveFatherIdForChild = (): string | null => {
    if (data.gender === "MALE") return personId;
    const husband = data.spouses.find((s) => !s.external);
    return husband?.id ?? data.spouses[0]?.id ?? null;
  };

  const createChild = async () => {
    const fatherId = resolveFatherIdForChild();
    if (!fatherId) {
      flash("اربط زوجاً أولاً لإضافة ابن تحت الأم", true);
      return;
    }
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_child",
        firstName: childForm.firstName,
        gender: childForm.gender,
        fatherId,
        motherId: data.gender === "FEMALE" ? personId : childForm.motherId || null,
        confirmNewPerson: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash(json.message ?? json.error ?? "فشل الإضافة", true);
      return;
    }
    flash("تمت إضافة الابن/ة");
    setChildForm({ firstName: "", gender: "MALE", motherId: "" });
    onRefresh();
  };

  const saveChildMother = async () => {
    if (!motherPick?.motherId) return;
    const res = await fetch(`/api/persons/${motherPick.childId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motherId: motherPick.motherId }),
    });
    if (!res.ok) {
      flash((await res.json()).error ?? "فشل ربط الأم", true);
      return;
    }
    flash("تم ربط الأم");
    setMotherPick(null);
    onRefresh();
  };

  const patchSpouseName = async (spouseId: string, firstName: string, fatherNameText: string) => {
    const res = await fetch(`/api/persons/${spouseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: firstName.trim(),
        fatherNameText: fatherNameText.trim() || null,
      }),
    });
    if (!res.ok) {
      flash((await res.json()).error ?? "فشل تعديل الزوج/ة", true);
      return;
    }
    flash("تم تعديل اسم الزوج/ة");
    onRefresh();
  };

  return (
    <section className="mt-4 rounded-xl border border-[#c9a227]/40 bg-[#faf8f4] p-4" dir="rtl">
      <h3 className="mb-2 font-bold text-[#14243d]">التعديل والإضافة</h3>
      <p className="mb-3 text-xs text-gray-600">
        ابحث عن «عمر» من الحقل أعلى الصفحة، ثم عدّل الاسم أو أضف زوجاً/ابناً أو اربط الأم هنا.
      </p>

      <h4 className="mb-1 text-xs font-semibold">اسم الشخص المختار</h4>
      <input
        className="mb-2 w-full rounded border px-2 py-2 text-sm"
        value={editName}
        onChange={(e) => setEditName(e.target.value)}
      />
      {!data.fatherId && (
        <input
          className="mb-2 w-full rounded border px-2 py-2 text-sm"
          placeholder="اسم الأب (نص) — خارج شجرة النسب"
          value={editFatherText}
          onChange={(e) => setEditFatherText(e.target.value)}
        />
      )}
      <button
        type="button"
        className="mb-4 rounded bg-[#1a2f4d] px-3 py-1.5 text-xs text-white"
        onClick={() => void savePersonName()}
      >
        حفظ الاسم
      </button>

      <h4 className="mb-1 text-xs font-semibold">تعديل أسماء الزوج/الزوجات</h4>
      <ul className="mb-4 space-y-2">
        {data.spouses.map((s) => (
          <SpouseNameRow key={s.id} spouse={s} onSave={patchSpouseName} onNavigate={onNavigate} />
        ))}
      </ul>

      <h4 className="mb-1 text-xs font-semibold">ربط زوج/ة من العائلة</h4>
      <PersonSearchCombobox
        gender={data.gender === "MALE" ? "FEMALE" : "MALE"}
        placeholder="ابحث بالاسم أو النسب الكامل…"
        onPick={(h) => void linkSpouseFromFamily(h)}
      />

      <h4 className="mb-1 mt-4 text-xs font-semibold">زوج/ة خارجية جديدة</h4>
      <div className="space-y-2">
        <input
          className="w-full rounded border px-2 py-2 text-sm"
          placeholder="الاسم"
          value={extSpouse.firstName}
          onChange={(e) => setExtSpouse({ ...extSpouse, firstName: e.target.value })}
        />
        <input
          className="w-full rounded border px-2 py-2 text-sm"
          placeholder="اسم الأب"
          value={extSpouse.fatherNameText}
          onChange={(e) => setExtSpouse({ ...extSpouse, fatherNameText: e.target.value })}
        />
        <select
          className="w-full rounded border px-2 py-2 text-sm"
          value={extSpouse.gender}
          onChange={(e) => setExtSpouse({ ...extSpouse, gender: e.target.value as "MALE" | "FEMALE" })}
        >
          <option value="FEMALE">أنثى</option>
          <option value="MALE">ذكر</option>
        </select>
        <button
          type="button"
          className="rounded bg-emerald-800 px-3 py-1.5 text-xs text-white"
          onClick={() => void createExternalSpouse()}
        >
          إضافة وربط
        </button>
      </div>

      {data.gender === "MALE" && (
        <>
          <h4 className="mb-1 mt-4 text-xs font-semibold">إضافة ابن/ة</h4>
          <div className="space-y-2">
            <input
              className="w-full rounded border px-2 py-2 text-sm"
              placeholder="الاسم"
              value={childForm.firstName}
              onChange={(e) => setChildForm({ ...childForm, firstName: e.target.value })}
            />
            <select
              className="w-full rounded border px-2 py-2 text-sm"
              value={childForm.gender}
              onChange={(e) => setChildForm({ ...childForm, gender: e.target.value as "MALE" | "FEMALE" })}
            >
              <option value="MALE">ذكر</option>
              <option value="FEMALE">أنثى</option>
            </select>
            <select
              className="w-full rounded border px-2 py-2 text-sm"
              value={childForm.motherId}
              onChange={(e) => setChildForm({ ...childForm, motherId: e.target.value })}
            >
              <option value="">الأم (اختياري)</option>
              {data.spouses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rounded bg-[#1a2f4d] px-3 py-1.5 text-xs text-white"
              onClick={() => void createChild()}
            >
              إضافة للنسب
            </button>
          </div>
        </>
      )}

      <h4 className="mb-1 mt-4 text-xs font-semibold">ربط الأم لابن موجود</h4>
      <ul className="space-y-2 text-xs">
        {data.childrenAsFather.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2">
            <button type="button" className="text-blue-700 underline" onClick={() => onNavigate(c.id)}>
              {c.firstName}
            </button>
            {c.mother ? (
              <span className="text-gray-600">الأم: {c.mother.firstName}</span>
            ) : (
              <>
                <select
                  className="rounded border px-1 py-1"
                  value={motherPick?.childId === c.id ? motherPick.motherId : ""}
                  onChange={(e) => setMotherPick({ childId: c.id, motherId: e.target.value })}
                >
                  <option value="">اختر الأم</option>
                  {data.spouses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rounded border px-2 py-0.5"
                  disabled={motherPick?.childId !== c.id || !motherPick?.motherId}
                  onClick={() => void saveChildMother()}
                >
                  حفظ
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      {msg && <p className="mt-2 text-sm text-green-700">{msg}</p>}
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
    </section>
  );
}

function SpouseNameRow({
  spouse,
  onSave,
  onNavigate,
}: {
  spouse: RelationsPayload["spouses"][0];
  onSave: (id: string, first: string, fatherText: string) => void;
  onNavigate: (id: string) => void;
}) {
  const [first, setFirst] = useState(spouse.firstName);
  const [fatherText, setFatherText] = useState(spouse.fatherNameText ?? "");
  useEffect(() => {
    setFirst(spouse.firstName);
    setFatherText(spouse.fatherNameText ?? "");
  }, [spouse.id, spouse.firstName, spouse.fatherNameText]);

  return (
    <li className="flex flex-wrap items-center gap-2 rounded border p-2">
      <input
        className="flex-1 rounded border px-2 py-1 text-sm"
        value={first}
        onChange={(e) => setFirst(e.target.value)}
      />
      {spouse.external && (
        <input
          className="flex-1 rounded border px-2 py-1 text-sm"
          placeholder="اسم الأب"
          value={fatherText}
          onChange={(e) => setFatherText(e.target.value)}
        />
      )}
      <button
        type="button"
        className="rounded border px-2 py-1 text-xs"
        onClick={() => void onSave(spouse.id, first, fatherText)}
      >
        حفظ
      </button>
      <button type="button" className="text-xs text-blue-700 underline" onClick={() => onNavigate(spouse.id)}>
        عرض
      </button>
    </li>
  );
}