import { BRAND, CHAIN, explorerAddress, explorerTx } from "@/config/brand";
import { ARBSYS, BATCH_POSTER_SEEN, BRIDGE, NODE_INTERFACE, PARENT, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { CONTRACTS, DEPLOYED, EVIDENCE_TXS, PARAMS, beaconLive } from "@/config/contracts";
import bytecode from "@/lib/contracts/bytecode.json";
import { checkCounts } from "@/lib/server/checks";
import { configCheck } from "@/lib/server/configcheck";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ path: "/evidence", title: `Evidence | ${BRAND.name}`, description: "Every address SETTLIX reads, a live check that the rollup still points at them, the SettlixBeacon build, and site check counts." });

const eth = (a: string) => `${PARENT.explorer}/address/${a}`;

export default async function EvidencePage() {
  const [cfg, checks] = await Promise.all([configCheck(), checkCounts(14)]);
  const rows: { name: string; addr: string; chain: string; href: string | null; why: string }[] = [
    { name: "NodeInterface", addr: NODE_INTERFACE, chain: CHAIN.name, href: null, why: "Virtual contract in the node: batch number and Ethereum confirmations per block (eth_call only)." },
    { name: "ArbSys", addr: ARBSYS, chain: CHAIN.name, href: null, why: "Precompile: the chain's own block number, used by SettlixBeacon to refuse blocks that do not exist yet." },
    { name: "SequencerInbox", addr: SEQUENCER_INBOX, chain: PARENT.name, href: eth(SEQUENCER_INBOX), why: "Receives every batch; SequencerBatchDelivered names the batch." },
    { name: "Rollup", addr: ROLLUP, chain: PARENT.name, href: eth(ROLLUP), why: "Answers chainId 4663, the inbox, the bridge and the challenge window." },
    { name: "Bridge", addr: BRIDGE, chain: PARENT.name, href: eth(BRIDGE), why: "The rollup's bridge; listed for completeness." },
    { name: "Batch poster (seen)", addr: BATCH_POSTER_SEEN, chain: PARENT.name, href: eth(BATCH_POSTER_SEEN), why: "Sender of the batch transactions read on 14 Dec 2026. Not used as a filter; it may change." },
  ];
  return (
    <>
      <PageHero eyebrow="Evidence" title="What this site reads, and proof it still points there" lede="Addresses, a live check against the rollup, the contract build, and how many traces this site has run." />
      <Block title="Addresses">
        <ul className="grid gap-3" data-testid="addresses">
          {rows.map((r) => (
            <li key={r.name} className="sx-card grid gap-1 p-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-6">
              <div>
                <p className="text-[18px]">{r.name}</p>
                <p className="qs-label">{r.chain}</p>
              </div>
              <div className="min-w-0">
                {r.href ? (
                  <a className="sx-u sx-addr" href={r.href} target="_blank" rel="noreferrer">
                    {r.addr}
                  </a>
                ) : (
                  <span className="sx-addr">{r.addr}</span>
                )}
                <p className="mt-1 text-[15px] text-[var(--color-muted)]">{r.why}</p>
              </div>
            </li>
          ))}
        </ul>
      </Block>
      <Block id="config" title="Live check against the rollup">
        <ul className="grid gap-3" data-testid="config-check">
          {cfg.items.map((i) => (
            <li key={i.what} className="sx-card grid gap-2 p-4 md:grid-cols-[300px_minmax(0,1fr)_auto] md:items-center md:gap-6">
              <span className="sx-mono text-[14px]">{i.what}</span>
              <span className="sx-addr">{i.answered ?? "not answered"}</span>
              <span>{i.matches === null ? <span className="sx-badge">not read</span> : i.matches ? <span className="sx-badge solid">same as this site</span> : <span className="sx-badge err">differs: site has {i.expected}</span>}</span>
            </li>
          ))}
        </ul>
        <p className="sx-note mt-4">Read {new Date(cfg.readAt).toISOString().replace("T", " ").slice(0, 19)} UTC, cached ten minutes. A &ldquo;no&rdquo; means the rollup was changed and the site&apos;s addresses need review.</p>
      </Block>
      <Block id="contract" title="SettlixBeacon">
        <dl className="sx-kv max-w-[1000px]">
          <dt>Status</dt>
          <dd data-testid="beacon-status">{beaconLive() ? "Deployed" : "Not deployed yet. Written and tested; no on-chain transaction exists for it."}</dd>
          {beaconLive() ? (
            <>
              <dt>Address</dt>
              <dd className="sx-addr">
                <a className="sx-u" href={explorerAddress(CONTRACTS.beacon)} target="_blank" rel="noreferrer">
                  {CONTRACTS.beacon}
                </a>
              </dd>
              {DEPLOYED.deployTx ? (
                <>
                  <dt>Deploy transaction</dt>
                  <dd className="sx-addr">
                    <a className="sx-u" href={explorerTx(DEPLOYED.deployTx)} target="_blank" rel="noreferrer">
                      {DEPLOYED.deployTx}
                    </a>
                  </dd>
                </>
              ) : null}
            </>
          ) : null}
          <dt>Creation code sha256</dt>
          <dd className="sx-addr">{bytecode.creationSha256}</dd>
          <dt>Constructor</dt>
          <dd className="sx-addr">
            publisher {DEPLOYED.publisher || "(set at deploy)"}, sequencerInbox {PARAMS.sequencerInbox}, rollup {PARAMS.rollup}, parentChainId {PARAMS.parentChainId}
          </dd>
          <dt>Owner, admin, fee, pause, upgrade</dt>
          <dd>None.</dd>
        </dl>
      </Block>
      <Block id="team" title="Team transactions">
        {EVIDENCE_TXS.length ? (
          <ul className="grid gap-2">
            {EVIDENCE_TXS.map((t) => (
              <li key={t.hash}>
                <a className="sx-u sx-addr" href={explorerTx(t.hash)} target="_blank" rel="noreferrer">
                  {t.hash}
                </a>{" "}
                {t.what}
              </li>
            ))}
          </ul>
        ) : (
          <p className="sx-body max-w-[1000px]">None yet. The deployment, the first checkpoint sync and the first record will be listed here with their gas read from each receipt once they are sent.</p>
        )}
      </Block>
      <Block id="checks" title="Traces run on this site" className="mb-12">
        <p className="sx-body max-w-[1000px]" data-testid="check-total">
          {checks.total.toLocaleString("en-US")} transaction traces that found a transaction ({checks.source === "memory" ? "counted in this server's memory since its last restart" : "counted in the site's store"}). Only a number per UTC day is kept: no hash, no address, no IP.
        </p>
        <ul className="mt-6 grid grid-cols-2 gap-2 font-mono text-[14px] sm:grid-cols-4 lg:grid-cols-7">
          {checks.byDay.map((d) => (
            <li key={d.day} className="sx-card px-3 py-2">
              {d.day.slice(5)}: {d.count}
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}
