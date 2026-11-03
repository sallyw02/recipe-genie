// Outlined "R" tile over an offset accent block. Colors come from the theme, so it follows dark mode.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect x="16" y="16" width="42" height="42" rx="9" fill="var(--accent)" />
      <rect x="6" y="6" width="42" height="42" rx="9" fill="var(--bg)" stroke="var(--ink)" strokeWidth="4" />
      <text
        x="27"
        y="38"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="28"
        fill="var(--ink)"
      >
        R
      </text>
    </svg>
  );
}
