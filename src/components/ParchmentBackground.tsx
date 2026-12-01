import { THEME } from "@/lib/branch-colors";

export default function ParchmentBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 40%, #fdfbf7 0%, ${THEME.parchment} 45%, ${THEME.parchmentDeep} 100%)`,
        }}
      />
      <svg className="absolute inset-0 h-full w-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="parch-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#8b7355" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#parch-grid)" />
      </svg>
      <div
        className="absolute left-2 top-20 h-24 w-24 rounded-full border border-[#d4af37]/20"
        style={{ boxShadow: "inset 0 0 20px rgba(212,175,55,0.08)" }}
      />
      <div className="absolute bottom-16 right-4 h-20 w-20 rounded-full border border-[#d4af37]/15" />
    </div>
  );
}