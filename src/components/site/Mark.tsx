/*
 * The SETTLIX mark: the owner's artwork (public/brand/settlix-mark.webp, written by scripts/make-assets.mjs --from) used as a CSS
 * mask, so it follows currentColor and reads on dark and on light surfaces.
 */
const MASK = "url(/brand/settlix-mark.webp) center / contain no-repeat";
export function Mark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
      style={{ width: size, height: size, backgroundColor: "currentColor", mask: MASK, WebkitMask: MASK }}
    />
  );
}

export function Wordmark({ className = "", size = 32 }: { className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <Mark size={size} />
      <span style={{ fontSize: size * 0.95, letterSpacing: "-0.02em", lineHeight: 1 }}>SETTLIX</span>
    </span>
  );
}
