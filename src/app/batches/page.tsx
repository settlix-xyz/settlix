import { BRAND, CHAIN, explorerAddress } from "@/config/brand";
import { PARENT } from "@/config/chainfacts";
import { CONTRACTS, beaconLive } from "@/config/contracts";
import { boardOrNull } from "@/lib/server/board-safe";
import { beaconState } from "@/lib/server/beacon";
import { fmtUtc } from "@/lib/settle";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";
import { BatchTable } from "@/components/board/BatchTable";
import { RecordByBlock } from "@/components/trace/RecordByBlock";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/batches", title: `Batches and checkpoints | ${BRAND.name}`, description: "The newest Robinhood Chain batches on Ethereum, and the SettlixBeacon checkpoints, each compared with both chains." });

const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

export default async function BatchesPage() {
  const [b, beacon] = await Promise.all([boardOrNull(), beaconState(12)]);
  return (
    <>
      <PageHero eyebrow="Batches" title="Batches on Ethereum" lede="Each row is one sequencer batch: the Robinhood Chain blocks it holds and the Ethereum transaction that delivered it." />
      <Block title="Newest batches">
        {b ? <BatchTable rows={b.batches} /> : <p className="sx-err">The batches could not be read just now.</p>}
      </Block>
      <Block id="beacon" title="SettlixBeacon checkpoints" className="mb-12">
        {!beaconLive() ? (
          <p className="sx-body max-w-[1000px]" data-testid="beacon-off">
            The SettlixBeacon contract is written and tested but not deployed yet, so there are no on-chain checkpoints to show. Once it is live, every checkpoint appears here with a comparison against Ethereum and the {CHAIN.name} node.
          </p>
        ) : beacon.error ? (
          <p className="sx-err">{beacon.error}</p>
        ) : (
          <>
            <dl className="sx-kv max-w-[900px]">
              <dt>Contract</dt>
              <dd className="sx-addr">
                <a className="sx-u" href={explorerAddress(CONTRACTS.beacon)} target="_blank" rel="noreferrer">
                  {CONTRACTS.beacon}
                </a>
              </dd>
              <dt>Publisher</dt>
              <dd className="sx-addr">{beacon.publisher}</dd>
              <dt>Checkpoints</dt>
              <dd>{beacon.count.toLocaleString("en-US")}</dd>
              <dt>Finality</dt>
              <dd>
                Ethereum block {beacon.finalizedParentBlock.toLocaleString("en-US")} {beacon.finalizedAt ? `(written ${fmtUtc(beacon.finalizedAt)})` : "(not written yet)"}
              </dd>
              <dt>Records by anyone</dt>
              <dd>{beacon.recordWrites.toLocaleString("en-US")}</dd>
            </dl>
            {beacon.recent.length ? (
              <table className="sx-table mt-8" data-testid="checkpoints">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Batch</th>
                    <th className="hidden md:table-cell">Blocks up to</th>
                    <th>Ethereum tx</th>
                    <th>Compared</th>
                  </tr>
                </thead>
                <tbody>
                  {beacon.recent.map((c) => (
                    <tr key={c.index}>
                      <td className="sx-mono">{c.index}</td>
                      <td className="sx-mono">{c.batch.toLocaleString("en-US")}</td>
                      <td className="sx-mono hidden md:table-cell">{c.rhBlockUpTo.toLocaleString("en-US")}</td>
                      <td>
                        <a className="sx-u sx-mono text-[14px]" href={`${PARENT.explorer}/tx/${c.parentTxHash}`} target="_blank" rel="noreferrer">
                          {short(c.parentTxHash)}
                        </a>
                      </td>
                      <td>
                        <span className={`sx-badge ${c.check.status === "matches" ? "solid" : c.check.status === "contradicted" ? "err" : ""}`}>{c.check.status}</span>
                        <span className="mt-1 block text-[13px] text-[var(--color-muted)]">{c.check.detail}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="sx-note mt-6">No checkpoint has been written yet.</p>
            )}
            <h3 className="sx-h3 mt-12">Record a block</h3>
            <div className="mt-4">
              <RecordByBlock />
            </div>
          </>
        )}
      </Block>
    </>
  );
}
