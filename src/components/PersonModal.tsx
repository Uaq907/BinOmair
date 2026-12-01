"use client";

import Link from "next/link";

export type PersonDetailView = {
  id: string;
  firstName: string;
  treeDisplayName: string | null;
  gender: string;
  isDeceased: boolean;
  deathDate: string | null;
  graveNumber: string | null;
  phone: string | null;
  photoUrl: string | null;
  father: { id: string; firstName: string } | null;
  mother: { id: string; firstName: string } | null;
  children: { id: string; firstName: string; gender: string; isDeceased: boolean }[];
  spouses: { id: string; firstName: string }[];
};

type Props = {
  person: PersonDetailView | null;
  onClose: () => void;
  onNavigate: (id: string) => void;
  canEdit?: boolean;
};

export default function PersonModal({ person, onClose, onNavigate, canEdit }: Props) {
  if (!person) return null;

  const displayName = person.treeDisplayName ?? person.firstName;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{displayName}</h2>
            <span
              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs ${
                person.isDeceased ? "bg-gray-200 text-gray-700" : "bg-green-100 text-green-800"
              }`}
            >
              {person.isDeceased ? "متوفى" : "حي"}
            </span>
          </div>
          <button type="button" onClick={onClose} className="text-2xl leading-none text-gray-400 hover:text-gray-700">
            ×
          </button>
        </div>

        {person.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.photoUrl} alt="" className="mb-4 h-32 w-32 rounded-xl object-cover" />
        )}

        <dl className="space-y-3 text-sm">
          {person.phone && (
            <div>
              <dt className="text-gray-500">الهاتف</dt>
              <dd className="font-medium" dir="ltr">
                {person.phone}
              </dd>
            </div>
          )}
          {person.father && (
            <div>
              <dt className="text-gray-500">الأب</dt>
              <dd>
                <button type="button" className="text-blue-600 hover:underline" onClick={() => onNavigate(person.father!.id)}>
                  {person.father.firstName}
                </button>
              </dd>
            </div>
          )}
          {person.mother && (
            <div>
              <dt className="text-gray-500">الوالدة</dt>
              <dd>
                <button type="button" className="text-blue-600 hover:underline" onClick={() => onNavigate(person.mother!.id)}>
                  {person.mother.firstName}
                </button>
              </dd>
            </div>
          )}
          {person.spouses.length > 0 && (
            <div>
              <dt className="text-gray-500">الزوج / الزوجة</dt>
              <dd className="flex flex-wrap gap-2">
                {person.spouses.map((s) => (
                  <button key={s.id} type="button" className="text-blue-600 hover:underline" onClick={() => onNavigate(s.id)}>
                    {s.firstName}
                  </button>
                ))}
              </dd>
            </div>
          )}
          {person.children.length > 0 && (
            <div>
              <dt className="text-gray-500">الأبناء والبنات</dt>
              <dd className="flex flex-wrap gap-2">
                {person.children.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`rounded-full px-2 py-0.5 hover:underline ${c.isDeceased ? "bg-gray-100 text-gray-600" : "bg-orange-50 text-blue-700"}`}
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
                  <dt className="text-gray-500">تاريخ الوفاة</dt>
                  <dd>{new Date(person.deathDate).toLocaleDateString("ar-AE")}</dd>
                </div>
              )}
              {person.graveNumber && (
                <div>
                  <dt className="text-gray-500">رقم القبر</dt>
                  <dd>{person.graveNumber}</dd>
                </div>
              )}
            </>
          )}
        </dl>

        {canEdit && (
          <div className="mt-6 border-t pt-4">
            <Link
              href={`/admin/members?edit=${person.id}`}
              className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              تعديل البيانات
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// typo fix - I used motionless wrongly in PersonModal - need to fix to fragment