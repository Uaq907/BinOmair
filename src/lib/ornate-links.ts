import type * as d3 from "d3";
import type { D3TreeNode } from "@/lib/tree";

/** تحويل polar (x=زاوية, y=نصف القطر) إلى إحداثيات الشاشة كما في FamilyTree */
function polarToXY(x: number, y: number) {
  return { px: y * Math.sin(x), py: -y * Math.cos(x) };
}

/** خط تفرع منحني منظم بين الأب والابن */
export function ornateCurvedLink(
  link: d3.HierarchyPointLink<D3TreeNode>,
): string {
  const s = link.source;
  const t = link.target;
  const { px: sx, py: sy } = polarToXY(s.x, s.y);
  const { px: tx, py: ty } = polarToXY(t.x, t.y);

  if (s.y === 0) {
    return `M${sx},${sy}Q${(sx + tx) / 2},${(sy + ty) / 2 - 8} ${tx},${ty}`;
  }

  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const bend = Math.min(28, Math.abs(t.y - s.y) * 0.35);
  const nx = -(ty - sy);
  const ny = tx - sx;
  const len = Math.hypot(nx, ny) || 1;
  const cx = mx + (nx / len) * bend;
  const cy = my + (ny / len) * bend;

  return `M${sx},${sy}Q${cx},${cy} ${tx},${ty}`;
}