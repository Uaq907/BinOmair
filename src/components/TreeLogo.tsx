export default function TreeLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="19" fill="#d4af37" fillOpacity="0.18" stroke="#d4af37" strokeWidth="1.2" />
      <path
        fill="#2e7d5a"
        d="M20 32c-4 0-7-2-8-5h16c-1 3-4 5-8 5z"
        opacity="0.9"
      />
      <path
        fill="#c9a227"
        d="M20 8c-1.2 7.5-5 11.5-11 13 4.5 2 7 5 8.5 8.5 2-4 5.5-6.5 10.5-8.5-6-1.5-9.5-5.5-8-13z"
      />
      <circle cx="20" cy="18" r="2.2" fill="#152a47" opacity="0.35" />
    </svg>
  );
}