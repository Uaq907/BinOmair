export default function GoldRibbons() {
  return (
  <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] hidden h-10 overflow-hidden opacity-90 sm:block" aria-hidden>
      <svg className="h-full w-full" viewBox="0 0 1200 40" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ribbon-gold-top" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#e8c96a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#d4af37" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path
          fill="url(#ribbon-gold-top)"
          d="M0,0 L1200,0 L1200,22 Q900,38 600,18 T0,28 Z"
        />
      </svg>
    </div>
  );
}