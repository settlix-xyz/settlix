/*
 * The SETTLIX mark, drawn in code until the owner's own logo arrives (referensi/tools/apply-owner-assets.mjs swaps it in):
 * three bars, one per stage, each longer than the last, the third ending in a closed ring (final). Follows currentColor.
 */
export function Mark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="3" y="6" width="11" height="3.2" rx="1.6" />
      <rect x="3" y="14.4" width="17" height="3.2" rx="1.6" />
      <rect x="3" y="22.8" width="19" height="3.2" rx="1.6" />
      <circle cx="26" cy="24.4" r="3.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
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
