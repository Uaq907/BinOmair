"use client";

import { useEffect, useState } from "react";

type PersonRow = {
  id: string;
  firstName: string;
  gender: string;
  fatherId: string | null;
  motherId: string | null;
};

type Props = {
  people: PersonRow[];
  editId?: string | null;
};

export default function MemberEditor({ people, editId }: Props) {
  const [form, setForm] = useState({
    firstName: "",
    gender: "MALE",
    fatherId: "",
    motherId: "",
    fatherNameText: "",
    phone: "",
    emirate: "",
    photoUrl: "",
    isDeceased: false,
    deathDate: "",
    graveNumber: "",
    showPhonePublic: false,
    showPhotoPublic: true,
    showEmiratePublic: false,
    showFullNamePublic: true,
    showFatherNamePublic: true,
  });
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(editId ?? null);

  useEffect(() => {
    if (editId) setEditing(editId);
  }, [editId]);

  useEffect(() => {
    if (!editing) return;
    fetch(`/api/persons/${editing}`)
      .then((r) => r.json())
      .then((p) => {
        setForm({
          firstName: p.firstName,
          gender: p.gender,
          fatherId: p.father?.id ?? "",
          motherId: p.mother?.id ?? "",
          fatherNameText: p.fatherNameText ?? "",
          phone: p.phone ?? "",
          emirate: p.emirate ?? "",
          photoUrl: p.photoUrl ?? "",
          isDeceased: p.isDeceased,
          deathDate: p.deathDate ? p.deathDate.slice(0, 10) : "",
          graveNumber: p.graveNumber ?? "",
          showPhonePublic: p.showPhonePublic ?? false,
          showPhotoPublic: p.showPhotoPublic ?? true,
          showEmiratePublic: p.showEmiratePublic ?? false,
          showFullNamePublic: p.showFullNamePublic ?? true,
          showFatherNamePublic: p.showFatherNamePublic ?? true,
        });
      });
  }, [editing]);

  const payload = () => ({
    ...form,
    fatherId: form.fatherId || null,
    motherId: form.motherId || null,
    fatherNameText: form.fatherNameText || null,
    phone: form.phone || null,
    emirate: form.emirate || null,
    photoUrl: form.photoUrl || null,
    deathDate: form.deathDate || null,
    graveNumber: form.graveNumber || null,
  });

  const save = async () => {
    setMessage("");
    const url = editing ? `/api/persons/${editing}` : "/api/persons";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload()),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "فشل الحفظ");
      return;
    }
    setMessage("تم الحفظ وتحديث الشجرة.");
    if (!editing) {
      setForm({
        firstName: "",
        gender: "MALE",
        fatherId: "",
        motherId: "",
        fatherNameText: "",
        phone: "",
        emirate: "",
        photoUrl: "",
        isDeceased: false,
        deathDate: "",
        graveNumber: "",
        showPhonePublic: false,
        showPhotoPublic: true,
        showEmiratePublic: false,
        showFullNamePublic: true,
        showFatherNamePublic: true,
      });
    }
    window.location.reload();
  };

  const addChild = async (confirmNewPerson = false) => {
    if (!editing || !form.firstName.trim()) return;
    const res = await fetch("/api/persons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: form.firstName,
        gender: form.gender,
        fatherId: editing,
        confirmNewPerson,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && data.code === "SIMILAR_EXISTS") {
      const list = (data.candidates as { pathLabel: string }[] | undefined)
        ?.map((c) => c.pathLabel)
        .join("\n");
      const addAnyway = window.confirm(
        `${data.message ?? "يوجد أشخاص بنفس الاسم"}\n\n${list ?? ""}\n\nهل تريد إضافة شخص جديد على أي حال؟`,
      );
      if (addAnyway) return addChild(true);
      return;
    }
    if (res.ok) {
      setMessage("تم إضافة المولود.");
      window.location.reload();
    }
  };

  return (
    <div className="max-w-xl rounded-xl border bg-white p-6">
      <h2 className="mb-4 font-bold">{editing ? "تعديل فرد" : "إضافة فرد"}</h2>
      {message && <p className="mb-3 text-sm text-green-700">{message}</p>}
      <div className="grid gap-3">
        {!editing && (
          <label className="text-sm">
            اختر للتعديل
            <select
              className="mt-1 w-full rounded border px-2 py-2"
              value={editing ?? ""}
              onChange={(e) => setEditing(e.target.value || null)}
            >
              <option value="">— جديد —</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-sm">
          الاسم الأول
          <input
            className="mt-1 w-full rounded border px-2 py-2"
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          />
        </label>
        <label className="text-sm">
          الجنس
          <select
            className="mt-1 w-full rounded border px-2 py-2"
            value={form.gender}
            onChange={(e) => setForm({ ...form, gender: e.target.value })}
          >
            <option value="MALE">ذكر</option>
            <option value="FEMALE">أنثى</option>
          </select>
        </label>
        <label className="text-sm">
          الأب
          <select
            className="mt-1 w-full rounded border px-2 py-2"
            value={form.fatherId}
            onChange={(e) => setForm({ ...form, fatherId: e.target.value })}
          >
            <option value="">—</option>
            {people
              .filter((p) => p.gender === "MALE")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName}
                </option>
              ))}
          </select>
        </label>
        <label className="text-sm">
          الوالدة
          <select
            className="mt-1 w-full rounded border px-2 py-2"
            value={form.motherId}
            onChange={(e) => setForm({ ...form, motherId: e.target.value })}
          >
            <option value="">—</option>
            {people
              .filter((p) => p.gender === "FEMALE")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName}
                </option>
              ))}
          </select>
        </label>
        {!form.fatherId && (
          <label className="text-sm">
            اسم الأب (نص — خارج الشجرة)
            <input
              className="mt-1 w-full rounded border px-2 py-2"
              value={form.fatherNameText}
              onChange={(e) => setForm({ ...form, fatherNameText: e.target.value })}
            />
          </label>
        )}
        <label className="text-sm">
          الإمارة
          <input
            className="mt-1 w-full rounded border px-2 py-2"
            value={form.emirate}
            onChange={(e) => setForm({ ...form, emirate: e.target.value })}
            placeholder="مثال: أبوظبي"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.showEmiratePublic}
            onChange={(e) => setForm({ ...form, showEmiratePublic: e.target.checked })}
          />
          عرض الإمارة للعامة
        </label>
        <label className="text-sm">
          الهاتف
          <input
            className="mt-1 w-full rounded border px-2 py-2"
            dir="ltr"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.showPhonePublic}
            onChange={(e) => setForm({ ...form, showPhonePublic: e.target.checked })}
          />
          عرض الهاتف للعامة
        </label>
        <label className="text-sm">
          الصورة الشخصية
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="mt-1 w-full text-sm"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const fd = new FormData();
              fd.append("file", file);
              const res = await fetch("/api/upload", { method: "POST", body: fd });
              const data = await res.json();
              if (res.ok && data.url) {
                setForm((f) => ({ ...f, photoUrl: data.url }));
                setMessage("تم رفع الصورة.");
              } else {
                setMessage(data.error ?? "فشل رفع الصورة");
              }
            }}
          />
          {form.photoUrl && (
            <p className="mt-1 truncate text-xs text-gray-500" dir="ltr">
              {form.photoUrl}
            </p>
          )}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isDeceased}
            onChange={(e) => setForm({ ...form, isDeceased: e.target.checked })}
          />
          متوفى
        </label>
        {form.isDeceased && (
          <>
            <label className="text-sm">
              تاريخ الوفاة
              <input
                type="date"
                className="mt-1 w-full rounded border px-2 py-2"
                value={form.deathDate}
                onChange={(e) => setForm({ ...form, deathDate: e.target.value })}
              />
            </label>
            <label className="text-sm">
              رقم القبر
              <input
                className="mt-1 w-full rounded border px-2 py-2"
                value={form.graveNumber}
                onChange={(e) => setForm({ ...form, graveNumber: e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={save} className="rounded bg-blue-600 px-4 py-2 text-white">
          حفظ
        </button>
        {editing && (
          <button type="button" onClick={() => void addChild()} className="rounded border px-4 py-2">
            إضافة مولود (بالاسم الحالي)
          </button>
        )}
      </div>
    </div>
  );
}