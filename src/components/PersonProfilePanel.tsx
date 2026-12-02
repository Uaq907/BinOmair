"use client";

import type { PersonDetailView } from "@/components/PersonModal";

function titleOf(p: PersonDetailView): string {
  return p.fullName?.trim() || p.treeDisplayName?.trim() || p.firstName;
}

function NavName({
  name,
  id,
  onNavigate,
  deceased,
}: {
  name: string;
  id: string;
  onNavigate: (id: string) => void;
  deceased?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onNavigate(id)}
      className={`rounded-full px-2.5 py-1 text-sm hover:underline ${
        deceased ? "bg-gray-100 text-gray-600" : "bg-[#fff8eb] text-[#1a4d7a] ring-1 ring-[#d4af37]/25"
      }`}
    >
      {name}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  if (!children) return null;
  return (
  <section className="rounded-xl border border-[#d4af37]/30 bg-white/70 p-3 shadow-sm">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#8b6914]">{title}</h3>
      <div className="space-y-2 text-sm text-[#14243d]">{children}</div>
    </section>
  );
}

function ChipList({ items, onNavigate }: { items: { id: string; displayName: string; isDeceased?: boolean }[]; onNavigate: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <NavName key={c.id} id={c.id} name={c.displayName} onNavigate={onNavigate} deceased={c.isDeceased} />
      ))}
    </div>
  );
}

type Props = {
  person: PersonDetailView;
  onNavigate: (id: string) => void;
};

export default function PersonProfilePanel({ person, onNavigate }: Props) {
  const emirate = person.emirate?.trim();
  const showBasic =
    Boolean(emirate) ||
    Boolean(person.mother) ||
    Boolean(person.phone) ||
    (person.isDeceased && (person.deathDate || person.graveNumber));

  return (
    <div className="space-y-4">

      {person.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.photoUrl} alt="" className="h-28 w-28 rounded-xl border-2 border-[#d4af37]/40 object-cover shadow-md" />
      )}

      {showBasic && (
      <Section title="البيانات الأساسية">
        {emirate && (
          <p>
            <span className="text-[#6b5c4a]">الإمارة: </span>
            <span className="font-medium">{emirate}</span>
          </p>
        )}
        {person.mother && (
          <div>
            <p className="text-[#6b5c4a]">اسم الأم</p>
            <NavName
              id={person.mother.id}
              name={person.mother.displayName}
              onNavigate={onNavigate}
            />
          </div>
        )}
        {person.phone && (
          <p dir="ltr">
            <span className="text-[#6b5c4a]">الهاتف: </span>
            <span className="font-medium">{person.phone}</span>
          </p>
        )}
        {person.isDeceased && person.deathDate && (
          <p>
            <span className="text-[#6b5c4a]">تاريخ الوفاة: </span>
            {new Date(person.deathDate).toLocaleDateString("ar-AE")}
          </p>
        )}
        {person.isDeceased && person.graveNumber && (
          <p>
            <span className="text-[#6b5c4a]">رقم القبر: </span>
            {person.graveNumber}
          </p>
        )}
      </Section>
      )}

      {person.gender === "FEMALE" && person.husbandHousehold && (
        <Section title="الزوج والعائلة">
          <div className="space-y-2">
            <div>
              <p className="text-[#6b5c4a]">الزوج</p>
              <NavName
                id={person.husbandHousehold.husband.id}
                name={person.husbandHousehold.husband.displayName}
                onNavigate={onNavigate}
                deceased={person.husbandHousehold.husband.isDeceased}
              />
            </div>
            {person.husbandHousehold.husband.emirate && (
              <p>
                <span className="text-[#6b5c4a]">إمارة الزوج: </span>
                {person.husbandHousehold.husband.emirate}
              </p>
            )}
            {person.husbandHousehold.husband.siblings.length > 0 && (
              <div>
                <p className="mb-1 text-[#6b5c4a]">إخوة الزوج وأخواته</p>
                <ChipList items={person.husbandHousehold.husband.siblings} onNavigate={onNavigate} />
              </div>
            )}
            {person.husbandHousehold.children.length > 0 && (
              <div>
                <p className="mb-1 text-[#6b5c4a]">الأبناء والبنات</p>
                <ChipList items={person.husbandHousehold.children} onNavigate={onNavigate} />
              </div>
            )}
          </div>
        </Section>
      )}

      {person.gender === "MALE" &&
        person.marriageHouseholds?.map((block, i) => (
          <Section key={block.spouse.id} title={person.marriageHouseholds!.length > 1 ? `الزوجة ${i + 1}` : "الزوجة والعائلة"}>
            <div className="space-y-2">
              <div>
                <p className="text-[#6b5c4a]">الزوجة</p>
                <NavName
                  id={block.spouse.id}
                  name={block.spouse.displayName}
                  onNavigate={onNavigate}
                  deceased={block.spouse.isDeceased}
                />
              </div>
              {block.spouse.emirate && (
                <p>
                  <span className="text-[#6b5c4a]">إمارة الزوجة: </span>
                  {block.spouse.emirate}
                </p>
              )}
              {block.spouse.siblings.length > 0 && (
                <div>
                  <p className="mb-1 text-[#6b5c4a]">إخوة الزوجة وأخواتها</p>
                  <ChipList items={block.spouse.siblings} onNavigate={onNavigate} />
                </div>
              )}
              {block.children.length > 0 && (
                <div>
                  <p className="mb-1 text-[#6b5c4a]">أبناء هذه الزوجة</p>
                  <ChipList items={block.children} onNavigate={onNavigate} />
                </div>
              )}
            </div>
          </Section>
        ))}
    </div>
  );
}