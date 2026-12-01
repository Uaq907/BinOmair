"use client";

import type { TreeStats } from "@/lib/tree-stats";
import { BRANCH_STYLES } from "@/lib/branch-colors";

type Props = {
  stats: TreeStats;
  onBranchClick: (name: "all" | "محمد" | "علي" | "خليفة") => void;
  activeBranch: string;
};

export default function TreeSidePanels({ stats, onBranchClick, activeBranch }: Props) {
  return (
    <>
      <aside className="pointer-events-none absolute left-3 top-3 z-10 hidden w-52 flex-col gap-3 lg:flex">
        <Panel title="إحصائيات العائلة">
          <StatRow label="إجمالي الأفراد" value={stats.total} highlight />
          <StatRow label="الأحياء" value={stats.living} />
          <StatRow label="المتوفون" value={stats.deceased} />
        </Panel>
        <Panel title="دليل الرموز">
          <LegendRow
            swatch={
              <span className="inline-block h-5 w-10 rounded-md border-2 border-dashed border-gray-500 bg-gray-100" />
            }
            text="حد متقطع — متوفى †"
          />
          <LegendRow swatch={<span className="flex h-5 w-5 items-center justify-center rounded-full border border-amber-700 bg-white text-xs font-bold text-amber-800">+</span>} text="لديه أبناء (طي/فتح)" />
          {( ["mohammed", "ali", "khalifa"] as const).map((k) => (
            <LegendRow
              key={k}
              swatch={
                <span
                  className="inline-block h-3 w-8 rounded-full"
                  style={{ background: BRANCH_STYLES[k].stroke }}
                />
              }
              text={`فرع ${BRANCH_STYLES[k].label}`}
            />
          ))}
        </Panel>
      </aside>

      <aside className="pointer-events-none absolute right-3 top-3 z-10 hidden w-48 lg:block">
        <Panel title="الفروع الرئيسية">
          <button
            type="button"
            onClick={() => onBranchClick("all")}
            className={`pointer-events-auto mb-2 w-full rounded-lg px-2 py-1.5 text-right text-sm transition ${
              activeBranch === "all" ? "bg-[#1a365d] text-white" : "hover:bg-[#f8f4ec]"
            }`}
          >
            كل الشجرة — {stats.total}
          </button>
          {stats.branches.map((b) => (
            <button
              key={b.firstName}
              type="button"
              onClick={() => onBranchClick(b.firstName as "محمد" | "علي" | "خليفة")}
              className={`pointer-events-auto mb-1.5 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
                activeBranch === b.firstName ? "bg-[#1a365d] text-white" : "hover:bg-[#f8f4ec]"
              }`}
            >
              <span style={{ color: activeBranch === b.firstName ? "#fff" : b.color }}>
                ● {b.label}
              </span>
              <span className="font-semibold">{b.count}</span>
            </button>
          ))}
        </Panel>
      </aside>
    </>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pointer-events-auto rounded-xl border border-[#d4c4a8]/80 bg-white/92 p-3 shadow-lg backdrop-blur-sm">
      <h2 className="mb-2 border-b border-[#e8dcc8] pb-1.5 text-sm font-bold text-[#1a365d]">
        {title}
      </h2>
      <div className="space-y-1.5 text-xs text-[#3d3428]">{children}</div>
    </div>
  );
}

function StatRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between gap-2">
      <span>{label}</span>
      <span className={`font-bold ${highlight ? "text-[#b8860b]" : ""}`}>{value}</span>
    </div>
  );
}

function LegendRow({ swatch, text }: { swatch: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2">
      {swatch}
      <span>{text}</span>
    </div>
  );
}