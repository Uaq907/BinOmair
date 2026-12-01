export default function DesertBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-32 overflow-hidden opacity-40"
      aria-hidden
    >
      <svg className="h-full w-full" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id="dune-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ebe4d8" stopOpacity="0" />
            <stop offset="100%" stopColor="#c9a86c" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          fill="url(#dune-grad)"
          d="M0,80 Q200,20 400,60 T800,40 T1200,70 L1200,120 L0,120 Z"
        />
        <path
          fill="#b8956a"
          fillOpacity="0.2"
          d="M0,95 Q300,50 600,85 T1200,55 L1200,120 L0,120 Z"
        />
        <path
          fill="#9a7b52"
          fillOpacity="0.15"
          d="M850,20 h40 v55 h-25 l-8,12 h-30 v-42z M820,35 h8 v40 h-8z"
        />
      </svg>
    </div>
  );
}