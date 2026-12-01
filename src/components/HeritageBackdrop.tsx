export default function HeritageBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.62] max-md:opacity-40" aria-hidden>
      <svg className="absolute inset-x-0 bottom-0 h-[42%] min-h-[140px] w-full" viewBox="0 0 1440 380" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="dune-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ebe4d8" stopOpacity="0" />
            <stop offset="35%" stopColor="#e5dccf" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#c4a574" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="dune-highlight" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#d4b896" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#f0e6d4" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#b8956a" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <rect x="0" y="80" width="1440" height="300" fill="url(#dune-sky)" />
        <path
          fill="url(#dune-highlight)"
          d="M0,220 C360,120 520,280 800,180 C980,110 1140,250 1440,160 L1440,380 L0,380 Z"
        />
        <path
          fill="#c9a86c"
          fillOpacity="0.28"
          d="M0,280 Q420,200 780,290 T1440,240 L1440,380 L0,380 Z"
        />
        <path
          fill="#b8956a"
          fillOpacity="0.22"
          d="M0,320 Q500,260 900,310 T1440,280 L1440,380 L0,380 Z"
        />
        {/* قلعة / برج تراثي */}
        <g transform="translate(1080, 92)" fill="#9a7b52" fillOpacity="0.45">
          <rect x="0" y="48" width="52" height="72" rx="2" />
          <rect x="10" y="28" width="32" height="22" rx="1" />
          <rect x="18" y="12" width="16" height="18" />
          <rect x="62" y="72" width="14" height="48" />
          <polygon points="26,12 8,28 44,28" fillOpacity="0.35" />
          <rect x="22" y="78" width="8" height="14" fill="#7a6348" fillOpacity="0.5" />
        </g>
        <g transform="translate(180, 250)" fill="none" stroke="#c9a227" strokeOpacity="0.12" strokeWidth="1">
          <ellipse cx="0" cy="0" rx="120" ry="40" />
          <ellipse cx="200" cy="20" rx="90" ry="28" />
        </g>
      </svg>
    </div>
  );
}