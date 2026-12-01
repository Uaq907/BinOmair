export default function TreeLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="15" fill="#d4af37" fillOpacity="0.25" />
      <path
        fill="#d4af37"
        d="M16 4c-1 6-4 9-8 10 3 1 5 3 6 6 2-3 5-5 8-6-4-1-6-4-6-10zm0 22c-3 0-5-2-6-4h12c-1 2-3 4-6 4z"
      />
      <path fill="#2e7d5a" d="M16 8v16M12 14h8M13 18h6" strokeWidth="0" />
    </svg>
  );
}