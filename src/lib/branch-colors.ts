export type BranchKey = "mohammed" | "ali" | "khalifa" | "center";

/** ألوان مطابقة للمخطط المرجعي */
export const BRANCH_STYLES: Record<
  BranchKey,
  { fill: string; stroke: string; link: string; text: string; label: string }
> = {
  center: {
    fill: "#152a47",
    stroke: "#d4af37",
    link: "#d4af37",
    text: "#ffffff",
    label: "الجذر",
  },
  mohammed: {
    fill: "#fff9ed",
    stroke: "#c9a227",
    link: "#d4a017",
    text: "#5c4208",
    label: "محمد",
  },
  ali: {
    fill: "#edf8f3",
    stroke: "#2e7d5a",
    link: "#3d9970",
    text: "#0d3d2c",
    label: "علي",
  },
  khalifa: {
    fill: "#faf0eb",
    stroke: "#8b4a2b",
    link: "#a0623d",
    text: "#4a2511",
    label: "خليفة",
  },
};

const BRANCH_BY_NAME: Record<string, BranchKey> = {
  محمد: "mohammed",
  علي: "ali",
  خليفة: "khalifa",
};

export function branchForFirstName(firstName: string): BranchKey | null {
  return BRANCH_BY_NAME[firstName] ?? null;
}

export const THEME = {
  navy: "#14243d",
  navyLight: "#1e3558",
  gold: "#d4af37",
  parchment: "#f4efe4",
  parchmentDeep: "#e8dfd0",
};

/** لوحات الأسلاف الثلاثة (محمد / علي / خليفة) */
export const BRANCH_PLAQUE: Record<Exclude<BranchKey, "center">, { bg: string; text: string; border: string }> = {
  mohammed: {
    bg: "linear-gradient(180deg,#faf0d4 0%,#e8c96a 42%,#c9a227 100%)",
    text: "#3d2e08",
    border: "#a67c15",
  },
  ali: {
    bg: "linear-gradient(180deg,#e8f8f1 0%,#6ecf9a 42%,#2e7d5a 100%)",
    text: "#0a3224",
    border: "#1f6b4a",
  },
  khalifa: {
    bg: "linear-gradient(180deg,#f8ebe3 0%,#c9956a 42%,#8b4a2b 100%)",
    text: "#3a1a0c",
    border: "#6b3820",
  },
};

export function nodePillBg(branch: BranchKey): string {
  if (branch === "center") return "transparent";
  const f = BRANCH_STYLES[branch].fill;
  return `linear-gradient(180deg, #fffef9 0%, #faf6ed 38%, ${f} 100%)`;
}