import Link from "next/link";
import { CHAIN, explorerTx } from "@/config/brand";
import { CONFIRM_PERIOD_BLOCKS, PARENT } from "@/config/chainfacts";
import { duration, fmtUtc, type Trace } from "@/lib/settle";
import { StageArt } from "@/components/trace/StageArt";

const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

/*
 * The four stage cards (the reference's four numbered cards). Without a trace they explain each stage; with one they show that
 * trace's real values. Server- and client-safe (no hooks).
 */
export function TraceCards({ trace }: { trace: Trace | null }) {
  const t = trace;
  const seq = t?.block ?? null;
  const posted = t?.posted ?? null;
  const cards: { n: number; title: string; body: React.ReactNode; art: "seq" | "post" | "final" | "window"; state?: string }[] = [
    {
      n: 1,
      title: "Sequenced",
      art: "seq",
      state: seq ? "done" : undefined,
      body: seq ? (
        <>
          <span className="sx-mono block text-[15px]">{fmtUtc(seq.timestamp)}</span>
          <span className="mt-1 block">
            Block{" "}
            <a className="sx-u" href={`${CHAIN.explorer}/block/${seq.number}`} target="_blank" rel="noreferrer">
              {seq.number.toLocaleString("en-US")}
            </a>
            {t?.status === "reverted" ? " (the transaction itself reverted)" : ""}
          </span>
        </>
      ) : (
        "The sequencer accepts the transaction and puts it in a Robinhood Chain block, usually within a second."
      ),
    },
    {
      n: 2,
      title: "Posted",
      art: "post",
      state: posted ? "done" : t?.found && t.batch === null ? "waiting" : undefined,
      body: posted ? (
        <>
          <span className="sx-mono block text-[15px]">{fmtUtc(posted.parentTime)}</span>
          <span className="mt-1 block">
            Batch {posted.batch.toLocaleString("en-US")} in Ethereum tx{" "}
            <a className="sx-u sx-mono text-[14px]" href={`${PARENT.explorer}/tx/${posted.parentTxHash}`} target="_blank" rel="noreferrer">
              {short(posted.parentTxHash)}
            </a>
            {seq && posted.parentTime ? <>, {duration(posted.parentTime - seq.timestamp)} after the block</> : null}
          </span>
        </>
      ) : t?.found && t.batch === null ? (
        "Not on Ethereum yet: the node reports 0 Ethereum confirmations for this block. Batches land about every one to two minutes."
      ) : (
        "The block goes into a sequencer batch, and a transaction on Ethereum delivers that batch to the rollup's inbox."
      ),
    },
    {
      n: 3,
      title: "Final",
      art: "final",
      state: t?.final ? "done" : posted ? "waiting" : undefined,
      body: posted ? (
        t?.final ? (
          <>
            <span className="sx-mono block text-[15px]">Yes, at or below finalized block {t.finalized?.number.toLocaleString("en-US")}</span>
            <span className="mt-1 block">Expected by Ethereum&apos;s epoch rule around {fmtUtc(t.finalEstimate)}.</span>
          </>
        ) : (
          <>
            <span className="sx-mono block text-[15px]">Not yet</span>
            <span className="mt-1 block">
              Ethereum has finalized up to block {t?.finalized?.number.toLocaleString("en-US") ?? "—"}; the batch is in block {posted.parentBlock.toLocaleString("en-US")}. Expected around {fmtUtc(t?.finalEstimate ?? null)}.
            </span>
          </>
        )
      ) : (
        "That Ethereum block becomes final when Ethereum's consensus finalizes it, normally 13 to 19 minutes later."
      ),
    },
    {
      n: 4,
      title: "Withdrawal window",
      art: "window",
      body: `Separate from all of the above: moving funds from Robinhood Chain back to Ethereum waits the rollup's challenge window, ${CONFIRM_PERIOD_BLOCKS.toLocaleString("en-US")} Ethereum blocks (about 6.4 days). A final batch does not shorten it.`,
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4" data-testid="stage-cards">
      {cards.map((c, i) => (
        <article key={c.n} className="sx-card flex min-h-[313px] flex-col p-4" data-reveal style={{ ["--i" as string]: i }} data-state={c.state ?? "none"}>
          <div className="flex items-center justify-between">
            <span className="sx-num">{c.n}</span>
            {c.state === "done" ? <span className="sx-badge solid">read</span> : c.state === "waiting" ? <span className="sx-badge">waiting</span> : null}
          </div>
          <h3 className="sx-h3 mt-6">{c.title}</h3>
          <div className="mt-4 text-[18px] leading-[1.3] text-[var(--color-muted)]">{c.body}</div>
          <div className="mt-auto pt-6">
            <StageArt kind={c.art} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function TraceMeta({ trace }: { trace: Trace }) {
  return (
    <dl className="sx-kv">
      <dt>Transaction</dt>
      <dd className="sx-addr">
        <a className="sx-u" href={explorerTx(trace.tx)} target="_blank" rel="noreferrer">
          {trace.tx}
        </a>
      </dd>
      {trace.from ? (
        <>
          <dt>From → to</dt>
          <dd className="sx-addr">
            {trace.from} → {trace.to ?? "contract creation"}
          </dd>
        </>
      ) : null}
      <dt>Ethereum confirmations</dt>
      <dd>{trace.confirmations === null ? "—" : trace.confirmations.toLocaleString("en-US")} (from the Robinhood Chain node)</dd>
      <dt>Read at</dt>
      <dd>{new Date(trace.readAt).toISOString().replace("T", " ").slice(0, 19)} UTC</dd>
      {trace.notes.length ? (
        <>
          <dt>Notes</dt>
          <dd>{trace.notes.join(" ")}</dd>
        </>
      ) : null}
      <dt>Check it yourself</dt>
      <dd>
        Open the Ethereum transaction and look for SequencerBatchDelivered with the batch number above. <Link className="sx-u" href="/method#batch">How each value is read</Link>.
      </dd>
    </dl>
  );
}
