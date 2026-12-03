import { THEME } from "@/lib/branch-colors";

const CORNER = (
  <>
    <path
      fill="none"
      stroke="url(#poster-frame-gold)"
      strokeWidth="2.4"
      strokeLinecap="round"
      d="M4,88 L4,18 Q4,4 18,4 L92,4"
    />
    <path
      fill="none"
      stroke="#c9a227"
      strokeWidth="1"
      strokeOpacity="0.55"
      d="M12,80 L12,26 Q12,14 24,14 L84,14"
    />
    <circle cx="20" cy="20" r="4" fill={THEME.gold} fillOpacity="0.35" />
    <path fill={THEME.gold} fillOpacity="0.2" d="M28,4 L40,12 L28,20 L24,12 Z" />
  </>
);

/** إطار زوايا ذهبية — العرض الأفقي (مخطط المرجع) */
export default function PosterGoldFrame() {
  const sz = "h-[92px] w-[92px] md:h-[112px] md:w-[112px]";
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden>
      <svg className="absolute h-0 w-0">
        <defs>
          <linearGradient id="poster-frame-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f0dc98" />
            <stop offset="45%" stopColor={THEME.gold} />
            <stop offset="100%" stopColor="#8b6914" />
          </linearGradient>
        </defs>
      </svg>
      <svg className={`absolute left-1 top-1 ${sz}`} viewBox="0 0 96 96">
        {CORNER}
      </svg>
      <svg className={`absolute right-1 top-1 -scale-x-100 ${sz}`} viewBox="0 0 96 96">
        {CORNER}
      </svg>
      <svg className={`absolute bottom-1 left-1 -scale-y-100 ${sz}`} viewBox="0 0 96 96">
        {CORNER}
      </svg>
      <svg className={`absolute bottom-1 right-1 -scale-x-100 -scale-y-100 ${sz}`} viewBox="0 0 96 96">
        {CORNER}
      </svg>
    </div>
  );
}