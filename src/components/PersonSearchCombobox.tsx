"use client";

import { useEffect, useState } from "react";

export type PersonSearchHit = {
  id: string;
  firstName: string;
  gender: string;
  label: string;
};

type Props = {
  gender?: "MALE" | "FEMALE";
  placeholder?: string;
  onPick: (hit: PersonSearchHit) => void;
  disabled?: boolean;
};

export default function PersonSearchCombobox({ gender, placeholder, onPick, disabled }: Props) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PersonSearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 1) {
      setHits([]);
      return;
    }
    const t = window.setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({ q });
      if (gender) params.set("gender", gender);
      fetch(`/api/persons/search?${params}`)
        .then((r) => r.json())
        .then((data) => setHits(Array.isArray(data) ? data : []))
        .finally(() => setLoading(false));
    }, 280);
    return () => window.clearTimeout(t);
  }, [q, gender]);

  return (
    <div className="relative">
      <input
        type="search"
        disabled={disabled}
        placeholder={placeholder ?? "ابحث بالاسم أو «فلان بن فلان»..."}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full rounded-lg border border-[#c9baa8] px-3 py-2 text-sm"
      />
      {loading && <p className="mt-1 text-xs text-gray-500">جاري البحث...</p>}
      {hits.length > 0 && (
        <ul className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border bg-white py-1 shadow-lg">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-right text-sm hover:bg-[#f8f4ec]"
                onClick={() => {
                  onPick(h);
                  setQ("");
                  setHits([]);
                }}
              >
                {h.label}{" "}
                <span className="text-xs text-gray-400">({h.gender === "MALE" ? "ذكر" : "أنثى"})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}