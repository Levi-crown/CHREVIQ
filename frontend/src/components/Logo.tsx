interface LogoMarkProps {
  className?: string
}

// CHREVIQ mark: a QR finder pattern opened on the right so it reads as a "C",
// with a pink core and one pink tail module that turns it into a "Q".
// Drawn on a 4-unit module grid so it stays crisp at favicon sizes.
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path d="M0 0H28V8H24V4H4V24H24V20H28V28H0Z" fill="currentColor" />
      <rect x="8" y="8" width="12" height="12" fill="var(--pink)" />
      <rect x="28" y="28" width="4" height="4" fill="var(--pink)" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[var(--ink)]">
      <LogoMark className="w-7 h-7" />
      <span className="wordmark hidden sm:inline">CHREVIQ</span>
    </span>
  )
}
