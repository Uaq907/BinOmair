"use client";

import { useEffect, useState } from "react";
import type { PersonDetailView } from "@/components/PersonModal";
import type { OnTreeRefresh, TreePatchCreateChild } from "@/lib/tree-patch";
import PersonSearchCombobox, { type PersonSearchHit } from "@/components/PersonSearchCombobox";
import PersonProfilePanel from "@/components/PersonProfilePanel";

type Tab = "view" | "child" | "spouse";

type EditForm = {
  firstName: string;
  phone: string;
  isDeceased: boolean;
  deathDate: string;
  graveNumber: string;
  fatherNameText: string;
  notes: string;
  showPhonePublic: boolean;
  showPhotoPublic: boolean;
  showMotherPublic: boolean;
  showSpousePublic: boolean;
  showChildrenPublic: boolean;
  showMaritalStatusPublic: boolean;
  showDeceasedStatusPublic: boolean;
  showDeathDatePublic: boolean;
  showGraveNumberPublic: boolean;
  showEmiratePublic: boolean;
  showFullNamePublic: boolean;
  showFatherNamePublic: boolean;
  emirate: string;
  maritalStatus: string;
};

function PublicToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 rounded border border-[#d4af37]/30 bg-[#fffef8] px-2 py-1.5 text-[11px] text-[#5c4f3e]">
      <span>السماح بالعرض العام — {label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

const MARITAL_OPTIONS = [
  { value: "UNKNOWN", label: "غير محدد" },
  { value: "SINGLE", label: "أعزب / عزباء" },
  { value: "MARRIED", label: "متزوج / متزوجة" },
  { value: "WIDOWED", label: "أرمل / أرملة" },
  { value: "DIVORCED", label: "مطلق / مطلقة" },
] as const;

function fatherIdForChild(person: PersonDetailView, personId: string): string | null {
  if (person.gender === "MALE") return personId;
  const husband =
    person.husbandHousehold?.husband ??
    (person.spouses[0] ? { id: person.spouses[0].id } : null);
  return husband?.id ?? null;
}

type Props = {
  person: PersonDetailView | null;
  personId: string | null;
  loading?: boolean;
  open: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
  onRefresh: OnTreeRefresh;
};

export default function PersonTreeEditor({
  person,
  personId,
  loading,
  open,
  onClose,
  onNavigate,
  onRefresh,
}: Props) {
  const [tab, setTab] = useState<Tab>("view");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [edit, setEdit] = useState<EditForm>({
    firstName: "",
    phone: "",
    isDeceased: false,
    deathDate: "",
    graveNumber: "",
    fatherNameText: "",
    notes: "",
    showPhonePublic: false,
    showPhotoPublic: true,
    showMotherPublic: false,
    showSpousePublic: false,
    showChildrenPublic: false,
    showMaritalStatusPublic: false,
    showDeceasedStatusPublic: true,
    showDeathDatePublic: false,
    showGraveNumberPublic: false,
    showEmiratePublic: false,
    showFullNamePublic: true,
    showFatherNamePublic: true,
    emirate: "",
    maritalStatus: "UNKNOWN",
  });

  const [childForm, setChildForm] = useState({
    firstName: "",
    gender: "MALE" as "MALE" | "FEMALE",
    motherId: "",
    phone: "",
    emirate: "",
  });
  const [similarChild, setSimilarChild] = useState<
    { id: string; firstName: string; gender: string; pathLabel: string }[] | null
  >(null);
  const [spouseMode, setSpouseMode] = useState<"family" | "external">("family");
  const [extSpouse, setExtSpouse] = useState({
    firstName: "",
    fatherNameText: "",
    phone: "",
    emirate: "",
  });
  const [extSpouseSiblings, setExtSpouseSiblings] = useState<
    { id: string; firstName: string; gender: "MALE" | "FEMALE"; phone: string; emirate: string }[]
  >([]);

  const addSpouseSiblingRow = () => {
    setExtSpouseSiblings((rows) => [
      ...rows,
      { id: crypto.randomUUID(), firstName: "", gender: "FEMALE", phone: "", emirate: "" },
    ]);
  };

  useEffect(() => {
    if (!person) return;
    setEdit({
      firstName: person.firstName,
      phone: person.phone ?? "",
      isDeceased: person.isDeceased,
      deathDate: person.deathDate ? person.deathDate.slice(0, 10) : "",
      graveNumber: person.graveNumber ?? "",
      fatherNameText: person.fatherNameText ?? "",
      notes: person.notes ?? "",
      showPhonePublic: person.showPhonePublic ?? false,
      showPhotoPublic: person.showPhotoPublic ?? true,
      showMotherPublic: person.showMotherPublic ?? false,
      showSpousePublic: person.showSpousePublic ?? false,
      showChildrenPublic: person.showChildrenPublic ?? false,
      showMaritalStatusPublic: person.showMaritalStatusPublic ?? false,
      showDeceasedStatusPublic: person.showDeceasedStatusPublic ?? true,
      showDeathDatePublic: person.showDeathDatePublic ?? false,
      showGraveNumberPublic: person.showGraveNumberPublic ?? false,
      showEmiratePublic: person.showEmiratePublic ?? false,
      showFullNamePublic: person.showFullNamePublic ?? true,
      showFatherNamePublic: person.showFatherNamePublic ?? true,
      emirate: person.emirate ?? "",
      maritalStatus: person.maritalStatus ?? "UNKNOWN",
    });
    setTab("view");
    setMsg("");
    setErr("");
  }, [person?.id, person]);

  const flash = (text: string, isErr = false) => {
    if (isErr) setErr(text);
    else setMsg(text);
    window.setTimeout(() => {
      setMsg("");
      setErr("");
    }, 4000);
  };

  const saveEdit = async () => {
    if (!personId || saving) return;
    setSaving(true);
    const res = await fetch(`/api/persons/${personId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: edit.firstName,
        phone: edit.phone || null,
        isDeceased: edit.isDeceased,
        deathDate: edit.deathDate || null,
        graveNumber: edit.graveNumber || null,
        fatherNameText: edit.fatherNameText || null,
        notes: edit.notes || null,
        showPhonePublic: edit.showPhonePublic,
        showPhotoPublic: edit.showPhotoPublic,
        showMotherPublic: edit.showMotherPublic,
        showSpousePublic: edit.showSpousePublic,
        showChildrenPublic: edit.showChildrenPublic,
        showMaritalStatusPublic: edit.showMaritalStatusPublic,
        showDeceasedStatusPublic: edit.showDeceasedStatusPublic,
        showDeathDatePublic: edit.showDeathDatePublic,
        showGraveNumberPublic: edit.showGraveNumberPublic,
        showEmiratePublic: edit.showEmiratePublic,
        showFullNamePublic: edit.showFullNamePublic,
        showFatherNamePublic: edit.showFatherNamePublic,
        emirate: edit.emirate || null,
        maritalStatus: edit.maritalStatus,
      }),
    });
    setSaving(false);
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "فشل الحفظ", true);
      return;
    }
    flash("تم الحفظ");
    onRefresh(undefined, {
      id: personId,
      firstName: edit.firstName,
      isDeceased: edit.isDeceased,
    });
  };

  const linkExistingChild = async (hit: PersonSearchHit) => {
    if (!personId || !person) return;
    const fatherId = fatherIdForChild(person, personId);
    if (!fatherId) {
      flash("اربط الزوج أولاً أو اختر الأب من الشجرة", true);
      return;
    }
    setSaving(true);
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link_child",
        personId: hit.id,
        fatherId,
        motherId: person.gender === "FEMALE" ? personId : null,
      }),
    });
    setSaving(false);
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "فشل الربط", true);
      return;
    }
    flash("تم ربط الفرد بالشجرة دون تكرار");
    onRefresh();
    onNavigate(hit.id);
  };

  const createChild = async (confirmNewPerson = false) => {
    if (saving) return;
    if (!personId || !person || !childForm.firstName.trim()) return;
    const fatherId = fatherIdForChild(person, personId);
    if (!fatherId) {
      flash("يجب تحديد الأب في الشجرة أو ربط الزوج", true);
      return;
    }
    setSaving(true);
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_child",
        firstName: childForm.firstName.trim(),
        gender: childForm.gender,
        fatherId,
        motherId:
          person.gender === "FEMALE"
            ? personId
            : childForm.motherId || null,
        phone: childForm.phone.trim() || null,
        emirate: childForm.emirate.trim() || null,
        confirmNewPerson,
      }),
    });
    setSaving(false);
    const data = await res.json();
    if (res.status === 409 && data.code === "SIMILAR_EXISTS") {
      setSimilarChild(data.candidates ?? []);
      flash(data.message ?? "يوجد أشخاص بنفس الاسم", true);
      return;
    }
    if (!res.ok) {
      flash(data.error ?? "فشل الإضافة", true);
      return;
    }
    setSimilarChild(null);
    flash("تم إضافة الابن/البنت");
    setChildForm({ firstName: "", gender: "MALE", motherId: "", phone: "", emirate: "" });
    onRefresh(data.treePatch as TreePatchCreateChild | undefined);
    if (data.id) onNavigate(data.id);
  };

  const linkSpouseFamily = async (hit: PersonSearchHit) => {
    if (!personId || !person) return;
    const husbandId = person.gender === "MALE" ? personId : hit.gender === "MALE" ? hit.id : "";
    const wifeId = person.gender === "FEMALE" ? personId : hit.gender === "FEMALE" ? hit.id : "";
    if (!husbandId || !wifeId) {
      flash("الربط يتطلب زوجاً ذكراً وزوجة أنثى", true);
      return;
    }
    setSaving(true);
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "link_spouse", husbandId, wifeId }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      flash(data.error ?? "فشل ربط الزوجية", true);
      return;
    }
    flash("تم ربط الزوج/الزوجة من العائلة");
    onRefresh();
    onNavigate(hit.id);
  };

  const createExternalSpouse = async () => {
    if (!personId || !extSpouse.firstName.trim() || !extSpouse.fatherNameText.trim()) return;
    const siblings = extSpouseSiblings
      .filter((s) => s.firstName.trim())
      .map((s) => ({
        firstName: s.firstName.trim(),
        gender: s.gender,
        phone: s.phone.trim() || null,
        emirate: s.emirate.trim() || null,
      }));
    setSaving(true);
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_spouse_external",
        spouseOfId: personId,
        firstName: extSpouse.firstName.trim(),
        fatherNameText: extSpouse.fatherNameText.trim(),
        gender: person?.gender === "MALE" ? "FEMALE" : "MALE",
        phone: extSpouse.phone.trim() || null,
        emirate: extSpouse.emirate.trim() || null,
        siblings: siblings.length ? siblings : undefined,
      }),
    });
    setSaving(false);
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "فشل الإضافة", true);
      return;
    }
    flash("تم إضافة الزوج/الزوجة من خارج العائلة");
    setExtSpouse({ firstName: "", fatherNameText: "", phone: "", emirate: "" });
    setExtSpouseSiblings([]);
    onRefresh();
    if (data.id) onNavigate(data.id);
  };

  const panelClass = `fixed z-40 flex flex-col bg-[#faf7f0] shadow-[-12px_0_40px_rgba(20,36,61,0.18)] transition-transform duration-300 ease-out max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:max-h-[min(92dvh,640px)] max-md:w-full max-md:rounded-t-2xl max-md:border-t-2 max-md:border-[#d4af37]/50 md:inset-y-0 md:right-0 md:w-[min(100vw,28rem)] md:border-l-2 md:border-[#d4af37]/50 ${
    open
      ? "max-md:translate-y-0 md:translate-x-0"
      : "max-md:translate-y-full max-md:translate-x-0 md:translate-x-full"
  }`;

  return (
    <>
      <button
        type="button"
        aria-label="إغلاق"
        className={`fixed inset-0 z-30 bg-[#14243d]/20 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
      />
      <aside className={panelClass} dir="rtl" aria-hidden={!open}>
        <header className="shrink-0 border-b border-[#d4af37]/30 bg-gradient-to-l from-[#1a2f4d] to-[#14243d] px-3 py-2.5 text-[#f5e6b8]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold md:text-base">إدارة من الشجرة</h2>
            <button type="button" onClick={onClose} className="rounded-lg border border-[#d4af37]/40 px-2 py-1 text-xs">
              إغلاق
            </button>
          </div>
          {personId && (
            <nav className="mt-2 flex gap-1">
              {(
                [
                  ["view", "بيانات"],
                  ["child", "ابن/ابنة"],
                  ["spouse", "زوج/زوجة"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`rounded-md px-2.5 py-1 text-xs ${tab === id ? "bg-[#d4af37] text-[#1a2f4d]" : "bg-white/10"}`}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
          {loading && !person && <p className="py-8 text-center text-sm">جاري التحميل...</p>}
          {msg && <p className="mb-2 rounded bg-green-50 p-2 text-xs text-green-800">{msg}</p>}
          {err && <p className="mb-2 rounded bg-red-50 p-2 text-xs text-red-800">{err}</p>}

          {person && tab === "view" && (
            <PersonViewForm person={person} edit={edit} setEdit={setEdit} onNavigate={onNavigate} saving={saving} onSave={saveEdit} />
          )}

          {person && tab === "child" && (
            <fieldset className="space-y-3 text-sm" disabled={saving}>
              <p className="text-xs text-[#6b5c4a]">
                أدخل الاسم الأول فقط — يُربط تلقائياً بـ {person.firstName}. التنبيه يظهر فقط عند تطابق النسب بالكامل.
              </p>
              <label className="block font-semibold text-[#14243d]">ربط موجود</label>
              <PersonSearchCombobox onPick={linkExistingChild} />
              <hr className="border-[#e8dcc8]" />
              <label className="block font-semibold">إضافة جديد</label>
              <input
                className="w-full rounded border px-2 py-2"
                placeholder="الاسم الأول"
                value={childForm.firstName}
                onChange={(e) => setChildForm({ ...childForm, firstName: e.target.value })}
              />
              <select
                className="w-full rounded border px-2 py-2"
                value={childForm.gender}
                onChange={(e) => setChildForm({ ...childForm, gender: e.target.value as "MALE" | "FEMALE" })}
              >
                <option value="MALE">ابن</option>
                <option value="FEMALE">ابنة</option>
              </select>
              {person.gender === "MALE" && person.spouses.length > 0 && (
                <select
                  className="w-full rounded border px-2 py-2"
                  value={childForm.motherId}
                  onChange={(e) => setChildForm({ ...childForm, motherId: e.target.value })}
                >
                  <option value="">الأم (اختياري)</option>
                  {person.spouses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs">
                  الإمارة (اختياري)
                  <input
                    className="mt-1 w-full rounded border px-2 py-2"
                    value={childForm.emirate}
                    onChange={(e) => setChildForm({ ...childForm, emirate: e.target.value })}
                  />
                </label>
                <label className="block text-xs">
                  الهاتف (اختياري)
                  <input
                    className="mt-1 w-full rounded border px-2 py-2"
                    dir="ltr"
                    value={childForm.phone}
                    onChange={(e) => setChildForm({ ...childForm, phone: e.target.value })}
                  />
                </label>
              </div>
              {similarChild && similarChild.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs">
                  <p className="mb-2 font-semibold text-amber-900">
                    تطابق كامل لتسلسل النسب (نفس المسار حتى الجذر):
                  </p>
                  <ul className="mb-2 max-h-32 space-y-1 overflow-y-auto">
                    {similarChild.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          className="text-right text-[#1a2f4d] underline"
                          onClick={() =>
                            linkExistingChild({
                              id: c.id,
                              firstName: c.firstName,
                              gender: c.gender,
                              label: c.pathLabel,
                            })
                          }
                        >
                          {c.firstName} — {c.pathLabel}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="w-full rounded border border-amber-600 py-1.5 text-amber-900"
                    onClick={() => void createChild(true)}
                  >
                    إضافة شخص جديد على أي حال
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => void createChild(false)}
                className="w-full rounded-lg bg-[#1a2f4d] py-2 text-[#f5e6b8]"
              >
                حفظ الابن/البنت
              </button>
            </fieldset>
          )}

          {person && tab === "spouse" && (
            <fieldset className="space-y-3 text-sm" disabled={saving}>
              <label className="block text-xs font-semibold text-[#14243d]">بحث وربط زوج / زوجة</label>
              <p className="text-xs leading-relaxed text-[#6b5c4a]">
                اكتب في الحقل — يظهر <strong>الاسم الكامل</strong> في القائمة (من الشجرة أو مسجّل سابقاً). اختر
                الاسم لربط الزواج.
              </p>
              <PersonSearchCombobox
                gender={person.gender === "MALE" ? "FEMALE" : "MALE"}
                placeholder={
                  person.gender === "MALE"
                    ? "ابحث عن الزوجة بالاسم الكامل…"
                    : "ابحث عن الزوج بالاسم الكامل…"
                }
                onPick={linkSpouseFamily}
                onManualCreate={() => setSpouseMode("external")}
              />

              <div className="flex gap-2 border-t border-[#e8dcc8] pt-3">
                <button
                  type="button"
                  onClick={() => setSpouseMode("family")}
                  className={`flex-1 rounded py-1.5 text-xs ${spouseMode !== "external" ? "bg-[#1a2f4d] text-white" : "border"}`}
                >
                  بحث وربط
                </button>
                <button
                  type="button"
                  onClick={() => setSpouseMode("external")}
                  className={`flex-1 rounded py-1.5 text-xs ${spouseMode === "external" ? "bg-[#1a2f4d] text-white" : "border"}`}
                >
                  إضافة جديد (خارج العائلة)
                </button>
              </div>

              {spouseMode === "external" && (
                <>
                  <p className="rounded border border-[#d4af37]/30 bg-[#fffef8] px-2 py-2 text-xs leading-relaxed text-[#5c4f3e]">
                    أدخل <strong>اسم الزوجة أو الزوج</strong>، أو اكتب <strong>اسم الأب بالكامل</strong> في الحقل
                    الثاني لبناء الاسم الكامل (بن/بنت). الإمارة ورقم الهاتف اختياريان.
                  </p>
                  <label className="block text-xs font-medium text-[#14243d]">
                    اسم الزوجة / الزوج
                    <input
                      className="mt-1 w-full rounded border px-2 py-2 text-sm"
                      placeholder="مثال: فاطمة — أو الاسم الكامل إن وُجد"
                      value={extSpouse.firstName}
                      onChange={(e) => setExtSpouse({ ...extSpouse, firstName: e.target.value })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#14243d]">
                    اسم الأب بالكامل
                    <input
                      className="mt-1 w-full rounded border px-2 py-2 text-sm"
                      placeholder="للاسم الكامل: بن / بنت …"
                      value={extSpouse.fatherNameText}
                      onChange={(e) => setExtSpouse({ ...extSpouse, fatherNameText: e.target.value })}
                    />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-[#14243d]">
                      الإمارة (اختياري)
                      <input
                        className="mt-1 w-full rounded border px-2 py-2 text-sm"
                        placeholder="مثال: أبوظبي"
                        value={extSpouse.emirate}
                        onChange={(e) => setExtSpouse({ ...extSpouse, emirate: e.target.value })}
                      />
                    </label>
                    <label className="block text-xs font-medium text-[#14243d]">
                      رقم الهاتف (اختياري)
                      <input
                        className="mt-1 w-full rounded border px-2 py-2 text-sm"
                        dir="ltr"
                        placeholder="+971…"
                        value={extSpouse.phone}
                        onChange={(e) => setExtSpouse({ ...extSpouse, phone: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="border-t border-[#d4af37]/20 pt-2">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#14243d]">إخوة الزوج / الزوجة (اختياري)</span>
                      <button
                        type="button"
                        onClick={addSpouseSiblingRow}
                        className="rounded border border-[#c9a227]/60 px-2 py-1 text-xs font-bold text-[#1a2f4d]"
                        title="إضافة شقيق أو أخت"
                      >
                        + إضافة
                      </button>
                    </div>
                    {extSpouseSiblings.length === 0 && (
                      <p className="text-[11px] text-gray-500">اضغط + لإضافة اسم أخ أو أخت مع إمارة وهاتف إن رغبت.</p>
                    )}
                    {extSpouseSiblings.map((row, idx) => (
                      <div key={row.id} className="mb-2 space-y-2 rounded border border-[#e8dfc8] bg-[#faf7f0] p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-[#6b5c4a]">#{idx + 1}</span>
                          <button
                            type="button"
                            className="text-[10px] text-red-700"
                            onClick={() => setExtSpouseSiblings((rows) => rows.filter((r) => r.id !== row.id))}
                          >
                            حذف
                          </button>
                        </div>
                        <input
                          className="w-full rounded border px-2 py-1.5 text-sm"
                          placeholder="اسم الأخ / الأخت"
                          value={row.firstName}
                          onChange={(e) =>
                            setExtSpouseSiblings((rows) =>
                              rows.map((r) => (r.id === row.id ? { ...r, firstName: e.target.value } : r)),
                            )
                          }
                        />
                        <select
                          className="w-full rounded border px-2 py-1.5 text-sm"
                          value={row.gender}
                          onChange={(e) =>
                            setExtSpouseSiblings((rows) =>
                              rows.map((r) =>
                                r.id === row.id ? { ...r, gender: e.target.value as "MALE" | "FEMALE" } : r,
                              ),
                            )
                          }
                        >
                          <option value="FEMALE">أخت</option>
                          <option value="MALE">أخ</option>
                        </select>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            className="rounded border px-2 py-1.5 text-sm"
                            placeholder="الإمارة"
                            value={row.emirate}
                            onChange={(e) =>
                              setExtSpouseSiblings((rows) =>
                                rows.map((r) => (r.id === row.id ? { ...r, emirate: e.target.value } : r)),
                              )
                            }
                          />
                          <input
                            className="rounded border px-2 py-1.5 text-sm"
                            dir="ltr"
                            placeholder="الهاتف"
                            value={row.phone}
                            onChange={(e) =>
                              setExtSpouseSiblings((rows) =>
                                rows.map((r) => (r.id === row.id ? { ...r, phone: e.target.value } : r)),
                              )
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={createExternalSpouse} className="w-full rounded-lg bg-[#1a2f4d] py-2 text-[#f5e6b8]">
                    حفظ وربط الزواج
                  </button>
                </>
              )}
            </fieldset>
          )}
        </div>
      </aside>
    </>
  );
}

function PersonViewForm({
  person,
  edit,
  setEdit,
  onNavigate,
  saving,
  onSave,
}: {
  person: PersonDetailView;
  edit: EditForm;
  setEdit: (v: EditForm) => void;
  onNavigate: (id: string) => void;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <div className="space-y-3 text-sm">
      <div className="mb-4 rounded-lg border border-[#d4af37]/25 bg-[#faf7f0] p-2">
        <p className="mb-2 text-xs font-semibold text-[#6b5c4a]">معاينة العرض العام</p>
        <PersonProfilePanel person={person} onNavigate={onNavigate} />
      </div>
      <p className="text-xs font-semibold text-[#14243d]">تعديل البيانات</p>
      <label className="block">
        الاسم الأول
        <input
          className="mt-1 w-full rounded border px-2 py-2"
          value={edit.firstName}
          onChange={(e) => setEdit({ ...edit, firstName: e.target.value })}
        />
      </label>
      {!person.father && (
        <label className="block">
          اسم الأب (نص)
          <input
            className="mt-1 w-full rounded border px-2 py-2"
            value={edit.fatherNameText}
            onChange={(e) => setEdit({ ...edit, fatherNameText: e.target.value })}
          />
        </label>
      )}
      <label className="block">
        الإمارة
        <input
          className="mt-1 w-full rounded border px-2 py-2"
          value={edit.emirate}
          onChange={(e) => setEdit({ ...edit, emirate: e.target.value })}
          placeholder="مثال: أبوظبي"
        />
      </label>
      <PublicToggle
        label="الإمارة"
        checked={edit.showEmiratePublic}
        onChange={(showEmiratePublic) => setEdit({ ...edit, showEmiratePublic })}
      />
      <PublicToggle
        label="الاسم الكامل (بن/بنت)"
        checked={edit.showFullNamePublic}
        onChange={(showFullNamePublic) => setEdit({ ...edit, showFullNamePublic })}
      />
      <PublicToggle
        label="عرض اسم الوالد بدل الاسم الكامل للزوار"
        checked={edit.showFatherNamePublic}
        onChange={(showFatherNamePublic) => setEdit({ ...edit, showFatherNamePublic })}
      />
      <label className="block">
        الهاتف
        <input className="mt-1 w-full rounded border px-2 py-2" dir="ltr" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
      </label>
      <PublicToggle
        label="رقم الهاتف"
        checked={edit.showPhonePublic}
        onChange={(showPhonePublic) => setEdit({ ...edit, showPhonePublic })}
      />
      <PublicToggle
        label="الصورة الشخصية"
        checked={edit.showPhotoPublic}
        onChange={(showPhotoPublic) => setEdit({ ...edit, showPhotoPublic })}
      />
      <PublicToggle
        label="اسم الأم"
        checked={edit.showMotherPublic}
        onChange={(showMotherPublic) => setEdit({ ...edit, showMotherPublic })}
      />
      <PublicToggle
        label="الزوج / الزوجة"
        checked={edit.showSpousePublic}
        onChange={(showSpousePublic) => setEdit({ ...edit, showSpousePublic })}
      />
      <PublicToggle
        label="الأبناء والبنات"
        checked={edit.showChildrenPublic}
        onChange={(showChildrenPublic) => setEdit({ ...edit, showChildrenPublic })}
      />
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={edit.isDeceased} onChange={(e) => setEdit({ ...edit, isDeceased: e.target.checked })} />
        متوفى
      </label>
      <PublicToggle
        label="حالة الشخص (حي / متوفى)"
        checked={edit.showDeceasedStatusPublic}
        onChange={(showDeceasedStatusPublic) => setEdit({ ...edit, showDeceasedStatusPublic })}
      />
      {edit.isDeceased && (
        <>
          <input type="date" className="w-full rounded border px-2 py-2" value={edit.deathDate} onChange={(e) => setEdit({ ...edit, deathDate: e.target.value })} />
          <PublicToggle
            label="تاريخ الوفاة"
            checked={edit.showDeathDatePublic}
            onChange={(showDeathDatePublic) => setEdit({ ...edit, showDeathDatePublic })}
          />
          <input
            className="w-full rounded border px-2 py-2"
            placeholder="رقم القبر"
            value={edit.graveNumber}
            onChange={(e) => setEdit({ ...edit, graveNumber: e.target.value })}
          />
          <PublicToggle
            label="رقم القبر"
            checked={edit.showGraveNumberPublic}
            onChange={(showGraveNumberPublic) => setEdit({ ...edit, showGraveNumberPublic })}
          />
        </>
      )}
      <label className="block">
        ملاحظات
        <textarea className="mt-1 w-full rounded border px-2 py-2" rows={2} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
      </label>
      <label className="block text-sm">
        الحالة الاجتماعية
        <select
          className="mt-1 w-full rounded border px-2 py-2"
          value={edit.maritalStatus}
          onChange={(e) => setEdit({ ...edit, maritalStatus: e.target.value })}
        >
          {MARITAL_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <PublicToggle
        label="الحالة الاجتماعية"
        checked={edit.showMaritalStatusPublic}
        onChange={(showMaritalStatusPublic) => setEdit({ ...edit, showMaritalStatusPublic })}
      />
      <button type="button" disabled={saving} onClick={onSave} className="w-full rounded-lg bg-[#1a2f4d] py-2.5 text-[#f5e6b8]">
        {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
      </button>
    </div>
  );
}