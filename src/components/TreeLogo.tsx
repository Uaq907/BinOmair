export default function TreeLogo({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id="logo-gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f0d878" />
          <stop offset="50%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#a67c15" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill="#0f1f35" stroke="url(#logo-gold)" strokeWidth="2.2" />
      <circle cx="24" cy="24" r="19" fill="url(#logo-gold)" fillOpacity="0.12" />
      <path
        fill="url(#logo-gold)"
        d="M24 10c-2 8-8 12-14 14 5 2 8 5 9 9 2-5 6-8 11-10-4-2-7-5-6-13z"
      />
      <path fill="#2e7d5a" d="M18 22h12M20 26h8" strokeWidth="0" opacity="0.85" />
      <ellipse cx="24" cy="34" rx="9" ry="3" fill="url(#logo-gold)" opacity="0.35" />
    </svg>
  );
}