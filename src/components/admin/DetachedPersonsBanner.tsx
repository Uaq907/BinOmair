import Link from "next/link";
import type { DetachedPersonSummary } from "@/lib/tree-detached";

type Props = {
  persons: DetachedPersonSummary[];
};

export default function DetachedPersonsBanner({ persons }: Props) {
  if (!persons.length) return null;

  const preview = persons.slice(0, 12);
  const more = persons.length - preview.length;

  return (
    <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm">
      <p className="font-bold text-amber-900">
        تنبيه: {persons.length} فرد غير ظاهرين في الشجرة العامة
      </p>
      <p className="mt-1 leading-relaxed text-amber-900/90">
        لا يُعدَّل الربط تلقائياً — راجع معرف الأب (`fatherId`) أو أصل الشجرة من صفحة الأعضاء
        والعلاقات.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {preview.map((p) => (
          <li key={p.id}>
            <Link
              href="/admin/members"
              className="inline-block rounded-full border border-amber-400/80 bg-white px-3 py-1 text-xs font-semibold hover:bg-amber-100"
            >
              {p.firstName}
              {p.reason === "missing_father_link" ? " (أب غير موجود)" : ""}
            </Link>
          </li>
        ))}
        {more > 0 && (
          <li className="self-center text-xs text-amber-800">+{more} آخرون</li>
        )}
      </ul>
      <Link
        href="/admin/members"
        className="mt-3 inline-block text-xs font-semibold text-amber-900 underline"
      >
        فتح قائمة الأعضاء
      </Link>
    </div>
  );
}