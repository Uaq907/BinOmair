import { THEME } from "@/lib/branch-colors";

export default function ParchmentBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 38%, #fefcf8 0%, ${THEME.parchment} 42%, ${THEME.parchmentDeep} 100%)`,
        }}
      />
      <svg className="absolute inset-0 h-full w-full opacity-[0.06]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="parch-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#8b7355" strokeWidth="0.45" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#parch-grid)" />
      </svg>
      {/* زوايا ذهبية كالمرجع */}
      <svg className="absolute left-3 top-3 h-16 w-16 opacity-25 md:left-5 md:top-5" viewBox="0 0 64 64" aria-hidden>
        <path
          fill="none"
          stroke="#d4af37"
          strokeWidth="1.5"
          d="M8 56 L8 12 Q8 8 12 8 L56 8"
        />
      </svg>
      <svg className="absolute right-3 top-3 h-16 w-16 -scale-x-100 opacity-25 md:right-5 md:top-5" viewBox="0 0 64 64" aria-hidden>
        <path fill="none" stroke="#d4af37" strokeWidth="1.5" d="M8 56 L8 12 Q8 8 12 8 L56 8" />
      </svg>
    </div>
  );
}