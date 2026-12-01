import { THEME } from "@/lib/branch-colors";

export default function ParchmentBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 85% 70% at 50% 42%, #fefcf8 0%, ${THEME.parchment} 38%, ${THEME.parchmentDeep} 100%)`,
        }}
      />
      <svg className="absolute inset-0 h-full w-full opacity-[0.05]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="parch-grid" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M 56 0 L 0 0 0 56" fill="none" stroke="#8b7355" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#parch-grid)" />
      </svg>
      <svg className="absolute bottom-32 left-6 h-24 w-24 opacity-[0.07] md:left-10" viewBox="0 0 120 120" aria-hidden>
        <path
          fill="#8b7355"
          d="M60 0 L73.2 46.8 120 46.8 81.6 75.6 95 122 60 93.6 25 122 38.4 75.6 0 46.8 46.8 46.8 Z"
        />
      </svg>
      <svg className="absolute left-4 top-3 h-20 w-20 opacity-30 md:left-6 md:top-5" viewBox="0 0 80 80">
        <path fill="none" stroke="#d4af37" strokeWidth="1.8" d="M10 70 L10 18 Q10 12 16 12 L64 12" />
        <circle cx="16" cy="16" r="3" fill="#d4af37" fillOpacity="0.4" />
      </svg>
      <svg
        className="absolute right-4 top-3 h-20 w-20 -scale-x-100 opacity-30 md:right-6 md:top-5"
        viewBox="0 0 80 80"
      >
        <path fill="none" stroke="#d4af37" strokeWidth="1.8" d="M10 70 L10 18 Q10 12 16 12 L64 12" />
        <circle cx="16" cy="16" r="3" fill="#d4af37" fillOpacity="0.4" />
      </svg>
      <div
        className="absolute inset-x-[8%] top-[12%] bottom-[18%] rounded-[40px] border border-[#d4af37]/[0.08]"
        style={{ boxShadow: "inset 0 0 80px rgba(212,175,55,0.04)" }}
      />
    </div>
  );
}