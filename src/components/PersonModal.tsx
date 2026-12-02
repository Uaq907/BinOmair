"use client";

import Link from "next/link";
import PersonTreeEditor from "@/components/PersonTreeEditor";

export type PersonDetailView = {
  id: string;
  firstName: string;
  treeDisplayName: string | null;
  fullName?: string;
  lineagePath?: string[];
  lineagePathKey?: string;
  gender: string;
  isDeceased: boolean;
  deathDate: string | null;
  graveNumber: string | null;
  phone: string | null;
  photoUrl: string | null;
  fatherNameText?: string | null;
  notes?: string | null;
  father: { id: string; firstName: string } | null;
  mother: { id: string; firstName: string } | null;
  siblings?: { id: string; firstName: string; gender: string }[];
  children: { id: string; firstName: string; gender: string; isDeceased: boolean }[];
  spouses: { id: string; firstName: string }[];
  showPhonePublic?: boolean;
  showPhotoPublic?: boolean;
  showMotherPublic?: boolean;
  showSpousePublic?: boolean;
  showChildrenPublic?: boolean;
  showMaritalStatusPublic?: boolean;
  showDeceasedStatusPublic?: boolean;
  showDeathDatePublic?: boolean;
  showGraveNumberPublic?: boolean;
  maritalStatus?: string;
};

function personTitle(p: PersonDetailView): string {
  const full = p.fullName?.trim();
  if (full) return full;
  const legacy = p.treeDisplayName?.trim();
  if (legacy) return legacy;
  return p.firstName;
}

type Props = {
  person: PersonDetailView | null;
  open: boolean;
  loading?: boolean;
  onClose: () => void;
  onNavigate: (id: string) => void;
  canEdit?: boolean;
  onRefresh?: (patch?: import("@/lib/tree-patch").TreePatchCreateChild) => void;
};

export default function PersonModal({
  person,
  open,
  loading,
  onClose,
  onNavigate,
  canEdit,
  onRefresh,
}: Props) {
  const personId = person?.id ?? null;

  if (canEdit && onRefresh) {
    return (
      <PersonTreeEditor
        person={person}
        personId={personId}
        loading={loading}
        open={open}
        onClose={onClose}
        onNavigate={onNavigate}
        onRefresh={onRefresh}
      />
    );
  }
  return (
    <>
      {/* تظليل خفيف على الشجرة فقط — بدون حجب كامل */}
      <button
        type="button"
        aria-label="إغلاق اللوحة"
        className={`fixed inset-0 z-30 bg-[#14243d]/15 transition-opacity duration-300 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
      />

      <aside
        className={`fixed z-40 flex flex-col bg-[#faf7f0] shadow-[-12px_0_40px_rgba(20,36,61,0.18)] transition-transform duration-300 ease-out max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:max-h-[min(88dvh,560px)] max-md:w-full max-md:rounded-t-2xl max-md:border-t-2 max-md:border-[#d4af37]/50 md:inset-y-0 md:right-0 md:w-[min(100vw,26rem)] md:border-l-2 md:border-[#d4af37]/50 ${
          open
            ? "max-md:translate-y-0 md:translate-x-0"
            : "max-md:translate-y-full max-md:translate-x-0 md:translate-x-full"
        }`}
        dir="rtl"
        aria-hidden={!open}
      >
        <header className="shrink-0 border-b border-[#d4af37]/30 bg-gradient-to-l from-[#1a2f4d] to-[#14243d] px-4 py-3 text-[#f5e6b8]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold md:text-lg">
              {loading && !person ? "جاري التحميل…" : person ? personTitle(person) : "بطاقة الفرد"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#d4af37]/40 px-2.5 py-1 text-sm hover:bg-white/10"
            >
              إغلاق
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {loading && !person && (
            <div className="flex flex-col items-center gap-3 py-12 text-sm text-[#6b5c4a]">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent" />
              جاري جلب البيانات…
            </div>
          )}

          {!loading && !person && open && (
            <p className="py-8 text-center text-sm text-red-700">تعذّر تحميل بيانات هذا الفرد.</p>
          )}

          {person && (
            <>
              <p className="mb-2 text-xl font-bold leading-relaxed text-[#14243d]">{personTitle(person)}</p>
              {person.lineagePathKey && !person.fullName?.trim() && (
                <p className="mb-2 text-xs text-[#6b5c4a]">تسلسل النسب: {person.lineagePathKey}</p>
              )}
              <span
                className={`mb-4 inline-block rounded-full px-2.5 py-0.5 text-xs ${
                  person.isDeceased
                    ? "border border-dashed border-gray-400 bg-gray-100 text-gray-700"
                    : "bg-green-100 text-green-800"
                }`}
              >
                {person.isDeceased ? "متوفى — رحمه الله" : "حي"}
              </span>

              {person.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.photoUrl} alt="" className="mb-4 h-32 w-32 rounded-xl object-cover shadow-md" />
              )}

              <dl className="space-y-3 text-sm">
                {person.phone && (
                  <div>
                    <dt className="text-[#6b5c4a]">الهاتف</dt>
                    <dd className="font-medium text-[#14243d]" dir="ltr">
                      {person.phone}
                    </dd>
                  </div>
                )}
                {person.father && (
                  <div>
                    <dt className="text-[#6b5c4a]">الأب</dt>
                    <dd>
                      <button
                        type="button"
                        className="font-medium text-[#1e5a8a] hover:underline"
                        onClick={() => onNavigate(person.father!.id)}
                      >
                        {person.father.firstName}
                      </button>
                    </dd>
                  </div>
                )}
                {person.mother && (
                  <div>
                    <dt className="text-[#6b5c4a]">الوالدة</dt>
                    <dd>
                      <button
                        type="button"
                        className="font-medium text-[#1e5a8a] hover:underline"
                        onClick={() => onNavigate(person.mother!.id)}
                      >
                        {person.mother.firstName}
                      </button>
                    </dd>
                  </div>
                )}
                {person.spouses.length > 0 && (
                  <div>
                    <dt className="text-[#6b5c4a]">الزوج / الزوجة</dt>
                    <dd className="flex flex-wrap gap-2">
                      {person.spouses.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="text-[#1e5a8a] hover:underline"
                          onClick={() => onNavigate(s.id)}
                        >
                          {s.firstName}
                        </button>
                      ))}
                    </dd>
                  </div>
                )}
                {person.children.length > 0 && (
                  <div>
                    <dt className="text-[#6b5c4a]">الأبناء والبنات</dt>
                    <dd className="flex flex-wrap gap-2">
                      {person.children.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`rounded-full px-2 py-0.5 hover:underline ${
                            c.isDeceased ? "bg-gray-100 text-gray-600" : "bg-[#fff3dc] text-[#1e5a8a]"
                          }`}
                          onClick={() => onNavigate(c.id)}
                        >
                          {c.firstName}
                        </button>
                      ))}
                    </dd>
                  </div>
                )}
                {person.isDeceased && (
                  <>
                    {person.deathDate && (
                      <div>
                        <dt className="text-[#6b5c4a]">تاريخ الوفاة</dt>
                        <dd className="text-[#14243d]">{new Date(person.deathDate).toLocaleDateString("ar-AE")}</dd>
                      </div>
                    )}
                    {person.graveNumber && (
                      <div>
                        <dt className="text-[#6b5c4a]">رقم القبر</dt>
                        <dd className="text-[#14243d]">{person.graveNumber}</dd>
                      </div>
                    )}
                  </>
                )}
              </dl>

              {canEdit && (
                <div className="mt-6 border-t border-[#d4af37]/25 pt-4">
                  <Link
                    href={`/admin/members?edit=${person.id}`}
                    className="inline-block rounded-lg bg-[#1a2f4d] px-4 py-2 text-sm text-[#f5e6b8] hover:bg-[#14243d]"
                  >
                    تعديل البيانات
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}