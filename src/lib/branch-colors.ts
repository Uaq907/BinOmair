export type BranchKey = "mohammed" | "ali" | "khalifa" | "center";

export const BRANCH_STYLES: Record<
  BranchKey,
  { fill: string; stroke: string; link: string; text: string; label: string }
> = {
  center: {
    fill: "#1a365d",
    stroke: "#c9a227",
    link: "#c9a227",
    text: "#ffffff",
    label: "الجذر",
  },
  mohammed: {
    fill: "#fff8e7",
    stroke: "#b8860b",
    link: "#d4a017",
    text: "#5c4208",
    label: "محمد",
  },
  ali: {
    fill: "#e8f5f0",
    stroke: "#1e6b4f",
    link: "#2d8a66",
    text: "#0d3d2c",
    label: "علي",
  },
  khalifa: {
    fill: "#f5ebe8",
    stroke: "#8b4513",
    link: "#a0522d",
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