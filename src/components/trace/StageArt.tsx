/* Line drawings at the foot of the stage cards (own art, one stroke weight, currentColor). */
export function StageArt({ kind }: { kind: "seq" | "post" | "final" | "window" }) {
  const common = { width: "100%", height: 66, viewBox: "0 0 296 66", fill: "none", stroke: "currentColor", strokeWidth: 1, "aria-hidden": true } as const;
  if (kind === "seq")
    return (
      <svg {...common}>
        {Array.from({ length: 7 }, (_, i) => (
          <rect key={i} x={1 + i * 42} y={14 + (i % 2) * 6} width={34} height={34} rx={3} />
        ))}
        <path d="M1 62h294" />
      </svg>
    );
  if (kind === "post")
    return (
      <svg {...common}>
        {Array.from({ length: 4 }, (_, i) => (
          <rect key={i} x={1 + i * 26} y={22} width={20} height={20} rx={2} />
        ))}
        <path d="M110 32h40M144 26l6 6-6 6" />
        <rect x={160} y={8} width={134} height={48} rx={4} />
        <path d="M172 20h40M172 32h72M172 44h56" />
      </svg>
    );
  if (kind === "final")
    return (
      <svg {...common}>
        <path d="M1 12h130M1 24h160M1 36h110M1 48h150M1 60h120" />
        <circle cx={250} cy={33} r={26} />
        <circle cx={250} cy={33} r={20} />
        <path d="M239 33l8 8 15-16" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M1 40h294" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${1 + i * 41.9} 30v20`} />
      ))}
      <rect x={1} y={10} width={42} height={14} rx={2} />
      <path d="M43 17h250" strokeDasharray="4 4" />
    </svg>
  );
}
