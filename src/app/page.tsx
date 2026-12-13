import Link from "next/link";
import { Suspense } from "react";
import { BRAND, CHAIN } from "@/config/brand";
import { BRIDGE, NODE_INTERFACE, ARBSYS, PARENT, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { CONTRACTS, beaconLive } from "@/config/contracts";
import { ArrowDown, ArrowUpRight } from "@/components/site/Icons";
import { TxField } from "@/components/site/TxField";
import { Burst } from "@/components/home/Burst";
import { MethodNotes } from "@/components/home/MethodNotes";
import { UseCards } from "@/components/home/UseCards";
import { LatestBatches } from "@/components/home/LatestBatches";
import { BeaconCard } from "@/components/home/BeaconCard";
import { TraceRealButton, TraceRunner } from "@/components/trace/TraceRunner";
import { boardOrNull } from "@/lib/server/board-safe";
import { NOT_A_GUARANTEE } from "@/lib/copy";
import { HOME_DESCRIPTION, HOME_TITLE, pageMeta } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

async function BurstLive() {
  const board = await boardOrNull();
  const bars = (board?.batches ?? []).slice(0, 16).map((b) => ({ batch: b.batch, wait: b.waitOldest, final: b.final }));
  return (
    <>
      <Burst bars={bars} />
      <p className="mt-2 text-center font-mono text-[12px] text-[var(--color-faint)]" data-testid="burst-caption">
        {bars.length
          ? `The ${bars.length} newest batches, newest at the top. Length and number: seconds the oldest block in each batch waited for Ethereum. Solid end: final.`
          : "Batch data could not be read just now. The board retries every 30 seconds."}
      </p>
    </>
  );
}

const STAGES = ["Accepted by the sequencer", "Posted to Ethereum in a batch", "Final on Ethereum"];

export default function Home() {
  return (
    <>
      {/* S1 hero frame */}
      <section className="sx-dark sx-frame relative" data-hero aria-labelledby="hero-title">
        <div className="grid min-h-[max(760px,calc(100svh-24px))] grid-cols-1 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
          <div className="flex flex-col px-5 pb-8 pt-[132px] md:px-10 md:pt-[160px]">
            <h1 id="hero-title" className="sx-h1 max-w-[520px]">
              Is your trade posted?
              <br />
              Is it final?
            </h1>
            <p className="sx-cond mt-8 max-w-[408px]">{BRAND.slogan}</p>
            <ol className="sx-steps mt-8" aria-label="The three stages">
              {STAGES.map((s, i) => (
                <li key={s} className="sx-step">
                  <span>{s}</span>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                </li>
              ))}
            </ol>
            <div className="mt-auto grid grid-cols-1 gap-2 pt-10 sm:flex sm:flex-wrap">
              <TraceRealButton>
                <span>
                  Trace a
                  <br className="hidden sm:inline" /> real tx
                </span>
                <ArrowUpRight size={14} />
              </TraceRealButton>
              <Link href="/board" className="sx-btn-sm">
                <span>
                  Open the
                  <br className="hidden sm:inline" /> board
                </span>
                <ArrowUpRight size={14} />
              </Link>
              <Link href="/method" className="sx-btn-sm">
                <span>
                  How it
                  <br className="hidden sm:inline" /> is read
                </span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
          <div className="relative flex flex-col px-5 pb-6 pt-0 md:px-10 lg:pb-10 lg:pt-[130px]">
            <div className="mx-auto w-full max-w-[600px] flex-1">
              <Suspense fallback={<Burst bars={[]} />}>
                <BurstLive />
              </Suspense>
            </div>
            <div className="mt-4 flex items-end gap-6 lg:mt-6">
              <div className="w-full max-w-[560px]">
                <TxField testid="hero-tx" />
              </div>
              <a href="#stages" className="sx-round ml-auto hidden shrink-0 lg:inline-grid" aria-label="Down to the stages">
                <span className="sx-bob inline-flex">
                  <ArrowDown size={18} />
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* S2 four stage cards + the one-click check */}
      <section id="stages" className="sx-section sx-wrap scroll-mt-24" aria-labelledby="s2">
        <h2 id="s2" className="sx-h2" data-reveal>
          Three stages, read from two chains.
        </h2>
        <p className="sx-body mt-5 max-w-[1360px]" data-reveal>
          A Robinhood Chain explorer shows the sequencer&apos;s confirmation, which arrives in seconds. For a large trade, an OTC fill or a settlement between desks, the question is later: has the block reached Ethereum, and has Ethereum made it final? {BRAND.name} answers both for any transaction, with the batch and the Ethereum transaction you can open yourself.
        </p>
        <div className="mt-12">
          <TraceRunner />
        </div>
        <p className="sx-note mt-6 max-w-[900px]">{NOT_A_GUARANTEE}</p>
      </section>

      {/* S3 paragraph */}
      <section className="sx-section sx-wrap mt-16" aria-labelledby="s3">
        <h2 id="s3" className="sx-h2" data-reveal>
          What is read
        </h2>
        <p className="sx-body mt-5 max-w-[1360px]" data-reveal>
          The batch that holds a block comes from the Robinhood Chain node itself (the NodeInterface at {NODE_INTERFACE.slice(0, 6)}…c8, findBatchContainingBlock and getL1Confirmations). The Ethereum transaction is the SequencerBatchDelivered log for that batch number on the rollup&apos;s SequencerInbox. Final means that Ethereum block is at or below Ethereum&apos;s finalized block. Every address was read from the chains, and every value links to a public explorer.
        </p>
      </section>

      {/* S4 two stacks + line */}
      <section className="sx-section sx-wrap mt-16 text-center" aria-labelledby="s4">
        <div className="flex flex-wrap items-center justify-center gap-x-28 gap-y-6" data-reveal>
          <Stack label={`${CHAIN.name}`} items={[{ t: "NI", n: `NodeInterface ${NODE_INTERFACE.slice(-4)}` }, { t: "AS", n: `ArbSys ${ARBSYS.slice(-4)}` }, { t: "SB", n: beaconLive() ? `SettlixBeacon ${CONTRACTS.beacon.slice(0, 6)}…` : "SettlixBeacon (not deployed yet)" }]} />
          <Stack label={PARENT.name} items={[{ t: "SI", n: `SequencerInbox ${SEQUENCER_INBOX.slice(0, 6)}…` }, { t: "RO", n: `Rollup ${ROLLUP.slice(0, 6)}…` }, { t: "BR", n: `Bridge ${BRIDGE.slice(0, 6)}…` }]} />
        </div>
        <h2 className="sx-lede mt-5" data-reveal>
          Read from both chains
        </h2>
        <p className="sx-lede mx-auto mt-2 max-w-[1000px] text-[var(--color-faint)]" data-reveal>
          The Robinhood Chain node for the batch, Ethereum for the transaction and its finality.
        </p>
      </section>

      {/* S5 dark card */}
      <section className="sx-wrap mt-24" aria-label="SettlixBeacon">
        <BeaconCard />
      </section>

      {/* S6 three cards */}
      <section className="sx-section sx-wrap mt-12" aria-labelledby="s6">
        <span className="sx-tick" aria-hidden />
        <h2 id="s6" className="sx-h2" data-reveal>
          Three ways to use it
        </h2>
        <div className="mt-5">
          <UseCards />
        </div>
      </section>

      {/* S7 latest batches */}
      <section className="sx-section sx-wrap mt-12" aria-labelledby="s7">
        <span className="sx-tick" aria-hidden />
        <h2 id="s7" className="sx-h2" data-reveal>
          Latest batches
        </h2>
        <div className="mt-5">
          <Suspense fallback={<p className="sx-note">Reading the newest batches from Ethereum…</p>}>
            <LatestBatches />
          </Suspense>
        </div>
        <div className="mt-8 flex justify-center">
          <Link href="/batches" className="sx-outline-pill">
            All batches
          </Link>
        </div>
      </section>

      {/* S8 method notes */}
      <section className="sx-section sx-wrap mb-12 mt-12" aria-labelledby="s8">
        <span className="sx-tick" aria-hidden />
        <h2 id="s8" className="sx-h2" data-reveal>
          Method notes
        </h2>
        <p className="mt-8 max-w-[640px] text-[16px] leading-[1.3] text-[var(--color-muted)]" data-reveal>
          How each stage is read, what the beacon can and cannot check, and where the numbers can be wrong.
        </p>
        <Link href="/method" className="sx-outline-pill mt-8 rounded-full" data-reveal>
          Read the method <ArrowUpRight size={14} />
        </Link>
        <div className="mt-8">
          <MethodNotes />
        </div>
      </section>
    </>
  );
}

function Stack({ label, items }: { label: string; items: { t: string; n: string }[] }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex">
        {items.map((it, i) => (
          <span key={it.t} title={it.n} className="grid h-16 w-16 place-items-center rounded-full border border-[#0b0b0b] font-mono text-[15px]" style={{ marginLeft: i ? -14 : 0, background: ["#0b0b0b", "#d9d9d9", "#ffffff"][i], color: i === 0 ? "#fff" : "#0b0b0b", zIndex: 3 - i }}>
            {it.t}
          </span>
        ))}
      </div>
      <span className="font-mono text-[13px] text-[var(--color-muted)]">{label}</span>
      <span className="sr-only">{items.map((i) => i.n).join(", ")}</span>
    </div>
  );
}
