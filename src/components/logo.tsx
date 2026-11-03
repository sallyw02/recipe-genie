// Outlined chef hat with an accent band. Colors come from the theme, so it follows dark mode.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <g stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round">
        <path
          d="M16 41 C7 39 7 24 18 24 C18 13 31 9 34 16 C40 9 55 15 48 26 C57 28 57 40 48 41 Z"
          fill="var(--bg)"
        />
        <rect x="16" y="41" width="32" height="13" rx="3" fill="var(--accent)" />
      </g>
    </svg>
  );
}
