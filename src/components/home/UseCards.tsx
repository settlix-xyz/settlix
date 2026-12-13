import Link from "next/link";
import { ArrowUpRight } from "@/components/site/Icons";

/* Home S6: three cards with their own line art on grey panels (the reference uses image cards in three greys). */
const CARDS = [
  {
    href: "/",
    hash: "#trace",
    title: "Check one transaction",
    body: "Paste a hash and get the block time, the batch and its Ethereum transaction, and whether that Ethereum block is final.",
    bg: "#f2f2f2",
    art: "one",
  },
  { href: "/board", title: "Watch the posting lag", body: "How long blocks wait before Ethereum, read from the newest batches, with the Ethereum transaction behind each number.", bg: "#d9d9d9", art: "lag" },
  { href: "/batches", hash: "#beacon", title: "Read the on-chain record", body: "Batch checkpoints kept on Robinhood Chain by SettlixBeacon, each compared with both chains on the page.", bg: "#a3a3a3", art: "rec" },
] as const;

function Art({ kind }: { kind: "one" | "lag" | "rec" }) {
  const p = { viewBox: "0 0 400 240", className: "h-full w-full", fill: "none", stroke: "#0b0b0b", strokeWidth: 1.2, "aria-hidden": true } as const;
  if (kind === "one")
    return (
      <svg {...p}>
        <rect x="60" y="88" width="280" height="64" rx="32" />
        <path d="M92 120h150" strokeDasharray="6 6" />
        <circle cx="304" cy="120" r="18" />
        <path d="M297 120h14M306 114l6 6-6 6" />
      </svg>
    );
  if (kind === "lag")
    return (
      <svg {...p}>
        <path d="M40 200h320M40 40v160" />
        {[70, 112, 54, 96, 140, 80, 64, 120].map((h, i) => (
          <rect key={i} x={60 + i * 36} y={200 - h} width="20" height={h} />
        ))}
      </svg>
    );
  return (
    <svg {...p}>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={80 + i * 18} y={50 + i * 22} width="200" height="70" rx="8" fill="#a3a3a3" />
          <path d={`M${100 + i * 18} ${76 + i * 22}h90M${100 + i * 18} ${96 + i * 22}h140`} />
        </g>
      ))}
    </svg>
  );
}

export function UseCards() {
  return (
    <div className="grid grid-cols-1 gap-[18px] md:grid-cols-3">
      {CARDS.map((c, i) => (
        <Link key={c.title} href={`${c.href}${"hash" in c ? c.hash : ""}`} className="group flex flex-col" data-reveal style={{ ["--i" as string]: i }}>
          <div className="aspect-[5/3] overflow-hidden rounded-xl" style={{ background: c.bg }}>
            <div className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]">
              <Art kind={c.art} />
            </div>
          </div>
          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-[24px] leading-[1.15] tracking-[-0.02em]">{c.title}</h3>
              <p className="mt-2 text-[16px] leading-[1.35] text-[var(--color-muted)]">{c.body}</p>
            </div>
            <span className="sx-arrowbtn shrink-0">
              <ArrowUpRight size={14} />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
