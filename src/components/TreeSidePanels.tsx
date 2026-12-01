"use client";

import type { TreeStats } from "@/lib/tree-stats";
import { BRANCH_STYLES, THEME } from "@/lib/branch-colors";

type Props = {
  stats: TreeStats;
  onBranchClick: (name: "all" | "محمد" | "علي" | "خليفة") => void;
  activeBranch: string;
};

export default function TreeSidePanels({ stats, onBranchClick, activeBranch }: Props) {
  return (
    <>
      <aside className="pointer-events-none absolute left-3 top-3 z-10 hidden w-[13.5rem] max-w-[30vw] md:block md:left-5 md:top-5 md:w-[14.5rem]">
        <OrnatePanel title="إحصائيات العائلة">
          <StatRow label="إجمالي الأفراد" value={stats.total} gold />
          <StatRow label="الأحياء" value={stats.living} />
          <StatRow label="المتوفون" value={stats.deceased} />
        </OrnatePanel>
      </aside>

      <aside className="pointer-events-none absolute bottom-[4.5rem] left-3 z-10 hidden w-[13.5rem] max-w-[30vw] sm:block md:bottom-28 md:left-5 md:w-[14.5rem]">
        <OrnatePanel title="دليل الرموز">
          <LegendRow
            swatch={
              <span className="inline-block h-5 w-11 rounded-lg border-2 border-dashed border-gray-500 bg-gray-50" />
            }
            text="إطار متقطع — متوفى (رحمه الله)"
          />
          <LegendRow
            swatch={
              <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#c9a227] bg-white text-[10px] font-bold text-[#8b6914]">
                +
              </span>
            }
            text="رمز الطي والفتح"
          />
          {(["mohammed", "ali", "khalifa"] as const).map((k) => (
            <LegendRow
              key={k}
              swatch={
                <span
                  className="inline-block h-2.5 w-9 rounded-full shadow-sm"
                  style={{ background: BRANCH_STYLES[k].stroke }}
                />
              }
              text={`فرع ${BRANCH_STYLES[k].label}`}
            />
          ))}
        </OrnatePanel>
      </aside>

      <aside className="pointer-events-none absolute right-3 top-3 z-10 hidden w-[13.5rem] max-w-[30vw] md:block md:right-5 md:top-5 md:w-[14.5rem]">
        <OrnatePanel title="الفروع الرئيسية">
          <BranchBtn
            label={`كل الشجرة — ${stats.total}`}
            active={activeBranch === "all"}
            onClick={() => onBranchClick("all")}
          />
          {stats.branches.map((b) => (
            <BranchBtn
              key={b.firstName}
              label={b.label}
              count={b.count}
              color={b.color}
              active={activeBranch === b.firstName}
              onClick={() => onBranchClick(b.firstName as "محمد" | "علي" | "خليفة")}
            />
          ))}
        </OrnatePanel>
      </aside>
    </>
  );
}

function OrnatePanel({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`pointer-events-auto overflow-hidden rounded-md shadow-lg ${className}`}
      style={{
        border: `2px solid ${THEME.gold}`,
        outline: `1px solid rgba(212,175,55,0.35)`,
        outlineOffset: "-4px",
        background: "linear-gradient(180deg, #fffdf8 0%, #f6efe3 48%, #f8f2e8 100%)",
        boxShadow: "0 6px 24px rgba(20,36,61,0.14), inset 0 1px 0 rgba(255,255,255,0.9)",
      }}
    >
      <h2
        className="border-b border-[#d4af37]/40 px-3 py-2 text-center text-[13px] font-bold tracking-wide text-[#f5e9c8] md:text-sm"
        style={{ background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navyLight} 100%)` }}
      >
        {title}
      </h2>
      <div className="space-y-1.5 px-3.5 py-3 text-[11px] leading-relaxed text-[#2c2418] md:text-xs">{children}</div>
    </div>
  );
}

function StatRow({
  label,
  value,
  gold,
}: {
  label: string;
  value: number;
  gold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[#e8dcc8]/80 pb-1 last:border-0 last:pb-0">
      <span>{label}</span>
      <span className={`text-sm font-bold ${gold ? "text-[#b8860b]" : "text-[#14243d]"}`}>{value}</span>
    </div>
  );
}

function LegendRow({ swatch, text }: { swatch: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2 leading-snug">
      <span className="shrink-0">{swatch}</span>
      <span>{text}</span>
    </div>
  );
}

function BranchBtn({
  label,
  count,
  color,
  active,
  onClick,
}: {
  label: string;
  count?: number;
  color?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mb-1 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-right transition ${
        active ? "text-white shadow-md" : "hover:bg-white/80"
      }`}
      style={
        active
          ? { background: THEME.navy }
          : { background: "rgba(255,255,255,0.5)" }
      }
    >
      <span className="flex items-center gap-1.5" style={{ color: active ? "#fff" : color ?? THEME.navy }}>
        {color && <span className="text-lg leading-none">●</span>}
        <span className="font-semibold">{label}</span>
      </span>
      {count !== undefined && <span className="font-bold tabular-nums">{count}</span>}
    </button>
  );
}