import Link from "next/link";
import { BRAND, CHAIN } from "@/config/brand";
import { PARENT } from "@/config/chainfacts";
import { boardOrNull } from "@/lib/server/board-safe";
import { readHistory } from "@/lib/server/history";
import { duration, fmtUtc } from "@/lib/settle";
import { NOT_A_GUARANTEE } from "@/lib/copy";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";
import { BatchTable } from "@/components/board/BatchTable";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/board", title: `Posting board | ${BRAND.name}`, description: "How far Ethereum is behind Robinhood Chain right now: posting lag, batch rate and finality lag, read live from both chains." });

function Stat({ label, value, note, testid }: { label: string; value: string; note: string; testid?: string }) {
  return (
    <div className="sx-card flex min-h-[200px] flex-col p-5" data-reveal data-testid={testid}>
      <span className="qs-label">{label}</span>
      <span className="mt-4 text-[44px] leading-none tracking-[-0.02em]">{value}</span>
      <span className="mt-auto pt-4 text-[15px] leading-snug text-[var(--color-muted)]">{note}</span>
    </div>
  );
}

export default async function BoardPage() {
  const [b, hist] = await Promise.all([boardOrNull(), readHistory()]);
  return (
    <>
      <PageHero eyebrow="Board" title="How far behind is Ethereum?" lede={`Read live from ${CHAIN.name} and Ethereum, refreshed every 30 seconds. Every number below comes from the batches listed under it.`} />
      {!b ? (
        <section className="sx-section sx-wrap">
          <p className="sx-err">Neither chain could be read just now. The board retries on the next visit.</p>
        </section>
      ) : (
        <>
          <section className="sx-section sx-wrap" data-testid="board-stats">
            <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
              <Stat testid="stat-lag" label="Not on Ethereum yet" value={duration(b.lagSec)} note={b.lastPosted ? `${(b.lagBlocks ?? 0).toLocaleString("en-US")} blocks between the head ${b.rh.head.toLocaleString("en-US")} and the newest posted block ${b.lastPosted.block.toLocaleString("en-US")} (batch ${b.lastPosted.batch.toLocaleString("en-US")}).` : "The newest posted block could not be found."} />
              <Stat label="Median wait, oldest block" value={duration(b.stats.medianWaitOldest)} note={`From a batch's first block to its Ethereum transaction, over the ${b.stats.batchesUsed} newest batches.`} />
              <Stat label="Batches per hour" value={b.window.perHour === null ? "—" : String(b.window.perHour)} note={`${b.window.batches} SequencerBatchDelivered logs in Ethereum blocks ${b.window.fromBlock.toLocaleString("en-US")}–${b.window.toBlock.toLocaleString("en-US")}.`} />
              <Stat label="Ethereum finality lag" value={duration(b.eth.finalityLagSec)} note={b.eth.finalized ? `Ethereum head ${b.eth.head.toLocaleString("en-US")}, finalized ${b.eth.finalized.number.toLocaleString("en-US")}.` : "Ethereum's finalized block could not be read."} />
            </div>
            <p className="sx-note mt-6">
              Read {fmtUtc(Math.floor(b.readAt / 1000))}. Median wait of the newest block in each batch: {duration(b.stats.medianWaitNewest)}. Median time between batches: {duration(b.stats.medianInterval)}. Median time from a batch to its expected finality (epoch-rule estimate): {duration(b.stats.medianToFinal)}.
            </p>
          </section>
          <Block title="Newest batches">
            <BatchTable rows={b.batches} />
            <p className="sx-note mt-4">
              Ranges come from the {CHAIN.name} node (NodeInterface); Ethereum transactions from {PARENT.name} logs. <Link className="sx-u" href="/method#lag">How these numbers are made</Link>.
            </p>
          </Block>
        </>
      )}
      <Block id="history" title="Hourly history" className="mb-12">
        <p className="sx-body max-w-[1000px]">
          The first board read in each UTC hour is kept: {hist.rows.length} of the last {hist.hoursAsked} hours have a row ({hist.source === "memory" ? "kept in this server's memory, lost on restart" : "kept in the site's store"}). Hours with no row had no visit; they stay empty.
        </p>
        {hist.rows.length ? (
          <table className="sx-table mt-6" data-testid="history">
            <thead>
              <tr>
                <th>Hour (UTC)</th>
                <th>Median wait</th>
                <th className="hidden sm:table-cell">Batches/h</th>
                <th>Not posted</th>
                <th className="hidden sm:table-cell">Finality lag</th>
              </tr>
            </thead>
            <tbody>
              {hist.rows.slice(0, 48).map((r) => (
                <tr key={r.hour}>
                  <td className="sx-mono text-[14px]">{r.hour.replace("T", " ")}:00</td>
                  <td className="sx-mono">{duration(r.medianWaitOldest)}</td>
                  <td className="sx-mono hidden sm:table-cell">{r.perHour ?? "—"}</td>
                  <td className="sx-mono">{duration(r.lagSec)}</td>
                  <td className="sx-mono hidden sm:table-cell">{duration(r.finalityLagSec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <p className="sx-note mt-6 max-w-[900px]">{NOT_A_GUARANTEE}</p>
      </Block>
    </>
  );
}
