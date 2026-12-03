"use client";

import { useEffect, useState } from "react";
import RelationsGraphPanel, { type RelationsPayload } from "@/components/RelationsGraphPanel";
import RelationsRelatedPeople from "@/components/RelationsRelatedPeople";
import RelationsPersonEditInline from "@/components/RelationsPersonEditInline";
import PersonSearchCombobox, { type PersonSearchHit } from "@/components/PersonSearchCombobox";
import RelationsFatherChildPicker from "@/components/RelationsFatherChildPicker";

export type HubScreen = "menu" | "view" | "edit" | "add" | "link";

type RelKind =
  | "son"
  | "daughter"
  | "husband"
  | "wife"
  | "father"
  | "mother"
  | "external";

const REL_LABELS: Record<RelKind, string> = {
  son: "ابن",
  daughter: "ابنة",
  husband: "زوج",
  wife: "زوجة",
  father: "أب",
  mother: "أم",
  external: "قريب خارج العائلة",
};

type Props = {
  personId: string;
  canEdit: boolean;
  onPersonChange: (id: string) => void;
  reloadKey: number;
  onReload: () => void;
};

export default function RelationsPersonHub({
  personId,
  canEdit,
  onPersonChange,
  reloadKey,
  onReload,
}: Props) {
  const [screen, setScreen] = useState<HubScreen>("menu");
  const [data, setData] = useState<RelationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [addKind, setAddKind] = useState<RelKind | null>(null);
  const [addStep, setAddStep] = useState(1);
  const [newFirstName, setNewFirstName] = useState("");
  const [newFatherText, setNewFatherText] = useState("");
  const [newGender, setNewGender] = useState<"MALE" | "FEMALE">("FEMALE");
  const [motherId, setMotherId] = useState("");

  const [linkKind, setLinkKind] = useState<RelKind | null>(null);
  const [linkMode, setLinkMode] = useState<"search" | "father_child">("search");
  const [linkManual, setLinkManual] = useState(false);

  const flash = (text: string, isErr = false) => {
    if (isErr) setErr(text);
    else setMsg(text);
    window.setTimeout(() => {
      setMsg("");
      setErr("");
    }, 4500);
  };

  const load = (soft = false) => {
    if (!soft) setLoading(true);
    fetch(`/api/relations/${personId}`)
      .then((r) => r.json())
      .then((d) => setData(d as RelationsPayload))
      .finally(() => {
        if (!soft) setLoading(false);
      });
  };

  useEffect(() => {
    load(reloadKey > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, reloadKey]);

  useEffect(() => {
    setScreen("menu");
    setAddKind(null);
    setLinkKind(null);
    setLinkManual(false);
  }, [personId]);

  const resetAdd = () => {
    setAddKind(null);
    setAddStep(1);
    setNewFirstName("");
    setNewFatherText("");
    setMotherId("");
  };

  const resetLink = () => {
    setLinkKind(null);
    setLinkMode("search");
    setLinkManual(false);
  };

  const canEditThis = data?.canEditThisPerson ?? canEdit;

  const fatherIdForChild = (): string | null => {
    if (!data) return null;
    if (data.gender === "MALE") return personId;
    const spouse = data.spouses[0];
    return spouse?.id ?? null;
  };

  const runAdd = async (kindOverride?: RelKind) => {
    const kind = kindOverride ?? addKind;
    if (!data || !kind) return;
    if (kind === "son" || kind === "daughter") {
      const fatherId = fatherIdForChild();
      if (!fatherId) {
        flash("لا يمكن إضافة ابن/ابنة — اربط زوجاً أولاً أو اختر أباً (ذكر)", true);
        return;
      }
      const res = await fetch("/api/persons/relations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_child",
          firstName: newFirstName.trim(),
          gender: kind === "son" ? "MALE" : "FEMALE",
          fatherId,
          motherId: data.gender === "FEMALE" ? personId : motherId || null,
          confirmNewPerson: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(json.message ?? json.error ?? "فشل الإضافة", true);
        return;
      }
      flash("تمت إضافة الابن/ة في شجرة النسب");
      resetAdd();
      setScreen("menu");
      onReload();
      return;
    }
    if (kind === "father" && !data.fatherId) {
      const res = await fetch("/api/persons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: newFirstName.trim(),
          gender: "MALE",
          fatherId: null,
          confirmNewPerson: true,
        }),
      });
      const created = await res.json();
      if (!res.ok) {
        flash(created.error ?? "فشل الإضافة", true);
        return;
      }
      const link = await fetch(`/api/persons/${personId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fatherId: created.id }),
      });
      if (!link.ok) {
        flash((await link.json()).error ?? "فشل الربط", true);
        return;
      }
      flash("تمت إضافة الأب وربطه");
      resetAdd();
      setScreen("menu");
      onReload();
      return;
    }
    if (kind === "mother") {
      const res = await fetch("/api/persons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: newFirstName.trim(),
          gender: "FEMALE",
          fatherId: null,
          confirmNewPerson: true,
        }),
      });
      const created = await res.json();
      if (!res.ok) {
        flash(created.error ?? "فشل الإضافة", true);
        return;
      }
      const link = await fetch(`/api/persons/${personId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motherId: created.id }),
      });
      if (!link.ok) {
        flash((await link.json()).error ?? "فشل الربط", true);
        return;
      }
      flash("تمت إضافة الأم وربطها");
      resetAdd();
      setScreen("menu");
      onReload();
      return;
    }
    if (kind === "husband" || kind === "wife" || kind === "external") {
      const gender = kind === "husband" ? "MALE" : "FEMALE";
      const res = await fetch("/api/persons/relations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_spouse_external",
          spouseOfId: personId,
          firstName: newFirstName.trim(),
          fatherNameText: newFatherText.trim(),
          gender,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        flash(json.error ?? "فشل الإضافة", true);
        return;
      }
      flash("تمت الإضافة وربط العلاقة");
      resetAdd();
      setScreen("menu");
      onReload();
    }
  };

  const linkSpouse = async (hit: PersonSearchHit) => {
    if (!data) return;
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
    resetLink();
    setScreen("menu");
    onReload();
  };

  const linkChild = async (childId: string) => {
    const fatherId = fatherIdForChild();
    if (!fatherId || !data) {
      flash("تعذر الربط — تحتاج أباً (ذكر) في السياق", true);
      return;
    }
    const res = await fetch("/api/persons/relations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link_child",
        personId: childId,
        fatherId,
        motherId: data.gender === "FEMALE" ? personId : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error ?? "فشل الربط", true);
      return;
    }
    flash("تم ربط الشخص دون إنشاء سجل جديد");
    resetLink();
    setScreen("menu");
    onReload();
  };

  const linkParent = async (parentId: string, role: "father" | "mother") => {
    if (role === "father" && data?.fatherId) {
      flash("لا يمكن تغيير الأب المُسجّل — يُربط فقط عند غياب أب في السجل", true);
      return;
    }
    const body =
      role === "father"
        ? { fatherId: parentId }
        : { motherId: parentId };
    const res = await fetch(`/api/persons/${personId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error ?? "فشل الربط", true);
      return;
    }
    flash(role === "father" ? "تم ربط الأب" : "تم ربط الأم");
    resetLink();
    setScreen("menu");
    onReload();
  };

  const openLinkManual = () => {
    setLinkManual(true);
    setNewFirstName("");
    setNewFatherText("");
  };

  if (loading || !data) {
    return <p className="text-sm">جاري تحميل بيانات الشخص…</p>;
  }

  return (
    <div className="space-y-3" dir="rtl">
      <header className="rounded-xl border bg-white p-4">
        <h2 className="text-lg font-bold text-[#14243d]">{data.patronymicTree.fullName}</h2>
        <p className="text-xs text-gray-500">{data.patronymicTree.pathKey}</p>
        {data.inLineageWarning && (
          <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">{data.inLineageWarning}</p>
        )}
      </header>

      {screen === "menu" && (
        <section className="rounded-xl border bg-white p-4">
          <h3 className="mb-2 text-sm font-bold text-[#14243d]">الأشخاص المرتبطون</h3>
          <RelationsRelatedPeople
            people={data.relatedPeople ?? []}
            canEditGlobal={canEdit}
            onRefresh={() => onReload()}
            onOpenPerson={onPersonChange}
          />
        </section>
      )}

      {screen === "menu" && canEdit && (
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["add", "إضافة شخص جديد"],
              ["link", "ربط شخص موجود"],
              ["edit", "تعديل هذا الشخص"],
              ["view", "عرض العلاقات"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="rounded-xl border border-[#c9a227]/50 bg-[#faf8f4] px-4 py-3 text-sm font-semibold text-[#1a2f4d] hover:bg-[#f0eadf]"
              onClick={() => {
                setScreen(id);
                resetAdd();
                resetLink();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {screen === "menu" && !canEdit && (
        <button
          type="button"
          className="w-full rounded-xl border px-4 py-3 text-sm"
          onClick={() => setScreen("view")}
        >
          عرض العلاقات
        </button>
      )}

      {screen === "view" && (
        <div>
          <ScreenBack onBack={() => setScreen("menu")} />
          <RelationsGraphPanel
            personId={personId}
            onNavigate={onPersonChange}
            reloadKey={reloadKey}
            viewOnly
          />
        </div>
      )}

      {screen === "edit" && (
        <div className="rounded-xl border bg-white p-4">
          <ScreenBack onBack={() => setScreen("menu")} />
          <RelationsPersonEditInline
            personId={personId}
            initialFirstName={data.firstName}
            initialFatherText={data.fatherNameText}
            hasFatherInTree={Boolean(data.fatherId)}
            canEdit={canEditThis}
            onCancel={() => setScreen("menu")}
            onSaved={() => {
              flash("تم الحفظ — تُحدَّث أسماء الأحفاد في المسارات تلقائياً");
              setScreen("menu");
              onReload();
            }}
          />
        </div>
      )}

      {screen === "add" && (
        <div className="rounded-xl border bg-white p-4">
          <ScreenBack
            onBack={() => {
              if (addStep > 1) setAddStep(addStep - 1);
              else {
                resetAdd();
                setScreen("menu");
              }
            }}
          />
          {addStep === 1 && (
            <>
              <p className="mb-2 text-sm font-semibold">اختر نوع العلاقة</p>
              <div className="grid gap-2">
                {(["son", "daughter", "wife", "husband", "father", "mother", "external"] as RelKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="rounded border px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]"
                    onClick={() => {
                      setAddKind(k);
                      if (k === "son") setNewGender("MALE");
                      if (k === "daughter") setNewGender("FEMALE");
                      if (k === "husband") setNewGender("MALE");
                      if (k === "wife") setNewGender("FEMALE");
                      setAddStep(2);
                    }}
                  >
                    {REL_LABELS[k]}
                  </button>
                ))}
              </div>
            </>
          )}
          {addStep === 2 && addKind && (
            <>
              <p className="mb-2 text-sm">إضافة {REL_LABELS[addKind]} لـ {data.firstName}</p>
              {(addKind === "wife" || addKind === "husband") && (
                <div className="mb-3">
                  <p className="mb-1 text-xs text-gray-600">ابحث بالاسم الكامل واختر من القائمة للربط</p>
                  <PersonSearchCombobox
                    gender={addKind === "wife" ? "FEMALE" : "MALE"}
                    placeholder={
                      addKind === "wife" ? "ابحث عن الزوجة بالاسم الكامل…" : "ابحث عن الزوج بالاسم الكامل…"
                    }
                    onPick={(h) => void linkSpouse(h)}
                  />
                </div>
              )}
              {(addKind === "external" || addKind === "wife" || addKind === "husband") && (
                <p className="mb-1 text-xs font-semibold text-[#14243d]">
                  {addKind === "wife" || addKind === "husband" ? "أو إضافة جديد يدوياً" : "بيانات الشخص"}
                </p>
              )}
              <input
                className="mb-2 w-full rounded border px-2 py-2 text-sm"
                placeholder="الاسم الأول"
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
              />
              {(addKind === "external" || addKind === "wife" || addKind === "husband") && (
                <input
                  className="mb-2 w-full rounded border px-2 py-2 text-sm"
                  placeholder="اسم الأب بالكامل (بن / بنت …)"
                  value={newFatherText}
                  onChange={(e) => setNewFatherText(e.target.value)}
                />
              )}
              {(addKind === "son" || addKind === "daughter") && data.gender === "MALE" && data.spouses.length > 0 && (
                <select
                  className="mb-2 w-full rounded border px-2 py-2 text-sm"
                  value={motherId}
                  onChange={(e) => setMotherId(e.target.value)}
                >
                  <option value="">الأم (اختياري)</option>
                  {data.spouses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="rounded bg-emerald-800 px-4 py-2 text-sm text-white"
                disabled={!newFirstName.trim() || ((addKind === "external" || addKind === "wife" || addKind === "husband") && !newFatherText.trim())}
                onClick={() => void runAdd()}
              >
                تأكيد الإضافة
              </button>
            </>
          )}
        </div>
      )}

      {screen === "link" && (
        <div className="rounded-xl border bg-white p-4">
          <ScreenBack
            onBack={() => {
              if (linkKind) resetLink();
              else setScreen("menu");
            }}
          />
          {!linkKind && (
            <>
              <p className="mb-2 text-sm font-semibold">ما نوع الربط؟</p>
              {(["son", "daughter", "wife", "husband", "father", "mother"] as RelKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className="mb-1 block w-full rounded border px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]"
                  onClick={() => setLinkKind(k)}
                >
                  ربط {REL_LABELS[k]} موجود
                </button>
              ))}
            </>
          )}
          {linkKind && (
            <>
              <p className="mb-2 text-sm">ربط {REL_LABELS[linkKind]} من العائلة</p>
              {(linkKind === "son" || linkKind === "daughter") && (
                <DashboardLinkMode linkMode={linkMode} setLinkMode={setLinkMode} />
              )}
              {linkKind === "husband" || linkKind === "wife" ? (
                <PersonSearchCombobox
                  gender={linkKind === "wife" ? "FEMALE" : "MALE"}
                  placeholder="بحث بالاسم الأول أو النسب الكامل…"
                  onPick={(h) => void linkSpouse(h)}
                  onManualCreate={openLinkManual}
                />
              ) : linkKind === "father" ? (
                <PersonSearchCombobox
                  gender="MALE"
                  placeholder="ابحث عن الأب بالاسم الكامل…"
                  onPick={(h) => void linkParent(h.id, "father")}
                  onManualCreate={openLinkManual}
                />
              ) : linkKind === "mother" ? (
                <PersonSearchCombobox
                  gender="FEMALE"
                  placeholder="ابحث عن الأم…"
                  onPick={(h) => void linkParent(h.id, "mother")}
                  onManualCreate={openLinkManual}
                />
              ) : linkMode === "father_child" ? (
                <RelationsFatherChildPicker onPickChild={(id) => void linkChild(id)} />
              ) : (
                <PersonSearchCombobox
                  gender={linkKind === "daughter" ? "FEMALE" : "MALE"}
                  placeholder="بحث بالاسم أو النسب الكامل…"
                  onPick={(h) => void linkChild(h.id)}
                  onManualCreate={openLinkManual}
                />
              )}
              {linkManual && linkKind && (
                <div className="mt-3 space-y-2 rounded-lg border border-dashed border-[#c9a227] bg-[#faf8f4] p-3">
                  <p className="text-xs font-semibold">إضافة يدوية وربط كـ{REL_LABELS[linkKind]}</p>
                  <input
                    className="w-full rounded border px-2 py-2 text-sm"
                    placeholder="الاسم الأول"
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                  />
                  {(linkKind === "wife" || linkKind === "husband") && (
                    <input
                      className="w-full rounded border px-2 py-2 text-sm"
                      placeholder="اسم الأب (خارجية)"
                      value={newFatherText}
                      onChange={(e) => setNewFatherText(e.target.value)}
                    />
                  )}
                  <button
                    type="button"
                    className="rounded bg-[#1a2f4d] px-3 py-2 text-sm text-white"
                    disabled={
                      !newFirstName.trim() ||
                      ((linkKind === "wife" || linkKind === "husband") && !newFatherText.trim())
                    }
                    onClick={() => {
                      void runAdd(linkKind).then(() => {
                        resetLink();
                        setScreen("menu");
                      });
                    }}
                  >
                    إنشاء وربط
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {msg && <p className="text-sm text-green-700">{msg}</p>}
      {err && <p className="text-sm text-red-700">{err}</p>}
    </div>
  );
}

function ScreenBack({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="mb-3 text-xs text-blue-700 underline" onClick={onBack}>
      ← رجوع
    </button>
  );
}

function DashboardLinkMode({
  linkMode,
  setLinkMode,
}: {
  linkMode: "search" | "father_child";
  setLinkMode: (m: "search" | "father_child") => void;
}) {
  return (
    <div className="mb-3 flex gap-2 text-xs">
      <button
        type="button"
        className={`rounded px-2 py-1 ${linkMode === "search" ? "bg-[#1a2f4d] text-white" : "border"}`}
        onClick={() => setLinkMode("search")}
      >
        بحث بالاسم الكامل
      </button>
      <button
        type="button"
        className={`rounded px-2 py-1 ${linkMode === "father_child" ? "bg-[#1a2f4d] text-white" : "border"}`}
        onClick={() => setLinkMode("father_child")}
      >
        اختيار الأب ثم الابن
      </button>
    </div>
  );
}
