export default function DesertBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 overflow-hidden md:h-44" aria-hidden>
      <svg className="h-full w-full" viewBox="0 0 1200 160" preserveAspectRatio="none">
        <defs>
          <linearGradient id="dune-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ebe4d8" stopOpacity="0" />
            <stop offset="55%" stopColor="#dcc9a3" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#b8956a" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          fill="url(#dune-grad)"
          d="M0,100 Q180,35 360,75 T720,55 T1080,85 T1200,70 L1200,160 L0,160 Z"
        />
        <path
          fill="#c9a86c"
          fillOpacity="0.22"
          d="M0,115 Q250,70 500,105 T950,80 T1200,100 L1200,160 L0,160 Z"
        />
        <g fill="#9a7b52" fillOpacity="0.35" transform="translate(820, 28) scale(1.2)">
          <rect x="0" y="20" width="36" height="52" />
          <rect x="8" y="8" width="20" height="14" />
          <rect x="42" y="32" width="8" height="40" />
          <rect x="14" y="42" width="8" height="12" opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}