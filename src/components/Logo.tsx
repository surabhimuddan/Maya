/** Illusion mark: a dashed circle (what you believe) offset from a solid one (what you demonstrate). */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight text-ink ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-accent-600" />
        <circle cx="13" cy="16" r="7" fill="none" stroke="#c7c2fd" strokeWidth="2" strokeDasharray="3 2.5" />
        <circle cx="19" cy="16" r="7" fill="none" stroke="#fff" strokeWidth="2.2" />
      </svg>
      <span className="text-lg">Illusion</span>
    </span>
  );
}
