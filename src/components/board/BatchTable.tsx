import { CHAIN } from "@/config/brand";
import { PARENT } from "@/config/chainfacts";
import { duration, fmtUtc } from "@/lib/settle";
import type { BatchRow } from "@/lib/server/board";

const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-4)}`;

/* Batches as read from Ethereum's SequencerBatchDelivered logs and the Robinhood Chain node. No horizontal scroll: on narrow
 * screens each row becomes a stacked card. */
export function BatchTable({ rows, compact = false }: { rows: BatchRow[]; compact?: boolean }) {
  if (!rows.length) return <p className="sx-note">No batch could be read just now.</p>;
  return (
    <>
      <table className="sx-table hidden lg:table" data-testid="batch-table">
        <thead>
          <tr>
            <th>Batch</th>
            <th>Robinhood Chain blocks</th>
            <th>On Ethereum</th>
            <th>Oldest block waited</th>
            {compact ? null : <th>Newest block waited</th>}
            <th>Final</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.batch}>
              <td className="sx-mono">{r.batch.toLocaleString("en-US")}</td>
              <td className="sx-mono text-[14px]">
                {r.rhFrom !== null && r.rhTo !== null ? (
                  <>
                    <a className="sx-u" href={`${CHAIN.explorer}/block/${r.rhFrom}`} target="_blank" rel="noreferrer">
                      {r.rhFrom.toLocaleString("en-US")}
                    </a>
                    {" – "}
                    <a className="sx-u" href={`${CHAIN.explorer}/block/${r.rhTo}`} target="_blank" rel="noreferrer">
                      {r.rhTo.toLocaleString("en-US")}
                    </a>
                  </>
                ) : (
                  "range not read"
                )}
              </td>
              <td className="text-[14px]">
                <a className="sx-u sx-mono" href={`${PARENT.explorer}/tx/${r.parentTxHash}`} target="_blank" rel="noreferrer">
                  {short(r.parentTxHash)}
                </a>
                <span className="block text-[var(--color-muted)]">
                  block {r.parentBlock.toLocaleString("en-US")}, {fmtUtc(r.parentTime).slice(11)}
                </span>
              </td>
              <td className="sx-mono">{duration(r.waitOldest)}</td>
              {compact ? null : <td className="sx-mono">{duration(r.waitNewest)}</td>}
              <td>{r.final ? <span className="sx-badge solid">final</span> : <span className="sx-badge">by ~{fmtUtc(r.finalEstimate).slice(11, 16)} UTC</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-3 lg:hidden" data-testid="batch-cards">
        {rows.map((r) => (
          <li key={r.batch} className="sx-card p-4 text-[15px]">
            <div className="flex items-center justify-between gap-3">
              <span className="sx-mono">Batch {r.batch.toLocaleString("en-US")}</span>
              {r.final ? <span className="sx-badge solid">final</span> : <span className="sx-badge">not final yet</span>}
            </div>
            <p className="mt-2 sx-mono text-[13px]">
              Blocks {r.rhFrom?.toLocaleString("en-US") ?? "?"} – {r.rhTo?.toLocaleString("en-US") ?? "?"}
            </p>
            <p className="mt-1 text-[var(--color-muted)]">
              Oldest waited {duration(r.waitOldest)}. On Ethereum at {fmtUtc(r.parentTime).slice(11)} in{" "}
              <a className="sx-u sx-mono" href={`${PARENT.explorer}/tx/${r.parentTxHash}`} target="_blank" rel="noreferrer">
                {short(r.parentTxHash)}
              </a>
              .
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
