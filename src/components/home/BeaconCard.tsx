import Link from "next/link";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, beaconLive } from "@/config/contracts";
import { ArrowUpRight } from "@/components/site/Icons";

/* Home S5: the dark card (reference: the dark feature card with an orbit diagram). Ours: the SettlixBeacon contract. */
export function BeaconCard() {
  const live = beaconLive();
  return (
    <div className="sx-dark grid grid-cols-1 overflow-hidden rounded-[24px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-reveal data-testid="beacon-card">
      <div className="flex flex-col p-6 md:p-10">
        <span className="sx-tag self-start">On-chain record</span>
        <h2 className="sx-h2 mt-8">SettlixBeacon</h2>
        <p className="sx-body mt-5 max-w-[560px] text-[var(--color-muted)]">
          A contract on {CHAIN.name} that keeps an append-only list of batch checkpoints: which Robinhood Chain blocks reached Ethereum, in which Ethereum transaction, and how far Ethereum has finalized. Anyone can record a block&apos;s stage from it; the stage comes from the checkpoints, never from the caller.
        </p>
        <p className="mt-5 font-mono text-[14px] text-[var(--color-muted)]">
          {live ? (
            <a className="sx-u" href={explorerAddress(CONTRACTS.beacon)} target="_blank" rel="noreferrer">
              {CONTRACTS.beacon}
            </a>
          ) : (
            "Not deployed yet. Written and tested; the address appears here once it is on chain."
          )}
        </p>
        <div className="mt-10 flex flex-wrap gap-3 md:mt-auto md:pt-10">
          <Link href="/batches#beacon" className="sx-btn-light">
            Checkpoints <ArrowUpRight size={14} />
          </Link>
          <Link href="/method#beacon" className="sx-btn-sm">
            What it can and cannot check <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
      <div className="relative grid min-h-[360px] place-items-center p-6">
        <svg viewBox="0 0 400 400" className="h-auto w-full max-w-[460px]" aria-hidden="true" fill="none" stroke="currentColor">
          <circle cx="200" cy="200" r="180" strokeOpacity="0.25" />
          <circle cx="200" cy="200" r="130" strokeOpacity="0.4" />
          <circle cx="200" cy="200" r="80" strokeOpacity="0.6" />
          <g className="sx-orbit">
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return <rect key={i} x={200 + Math.cos(a) * 180 - 9} y={200 + Math.sin(a) * 180 - 9} width="18" height="18" rx="3" fill="#0b0b0b" strokeOpacity={i % 3 === 0 ? 1 : 0.45} />;
            })}
          </g>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            return <circle key={i} cx={200 + Math.cos(a) * 130} cy={200 + Math.sin(a) * 130} r="6" fill="currentColor" fillOpacity={0.5} stroke="none" />;
          })}
          <rect x="166" y="166" width="68" height="68" rx="14" fill="#fff" stroke="none" />
          <g transform="translate(180 180)" fill="#0b0b0b" stroke="none">
            <rect x="0" y="4" width="14" height="4" rx="2" />
            <rect x="0" y="16" width="24" height="4" rx="2" />
            <rect x="0" y="28" width="28" height="4" rx="2" />
            <circle cx="36" cy="30" r="4" fill="none" stroke="#0b0b0b" strokeWidth="2.5" />
          </g>
        </svg>
      </div>
    </div>
  );
}
