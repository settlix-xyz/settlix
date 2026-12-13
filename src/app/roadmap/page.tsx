import { BRAND } from "@/config/brand";
import { beaconLive } from "@/config/contracts";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";

export const metadata = pageMeta({ path: "/roadmap", title: `Roadmap | ${BRAND.name}`, description: "What SETTLIX does today and what is planned, each labelled." });

const NOW = [
  { t: "Three-stage trace for any transaction", d: "Sequenced, posted (batch and Ethereum transaction), final. /tx/<hash> and the home page." },
  { t: "Trace a real tx, no wallet", d: "Picks a recent final transaction and traces it in the browser against public endpoints." },
  { t: "Posting board", d: "Lag, batch rate and finality lag from the newest batches, plus an hourly history kept from the first read of each hour." },
  { t: "Rollup config check", d: "Asks the rollup on Ethereum for its inbox, bridge, chain id and challenge window and compares them with the site's addresses." },
];

const STAGE1 = [
  { t: "SettlixBeacon on chain", d: beaconLive() ? "Deployed. Checkpoints are compared with both chains on /batches." : "Written and tested, not deployed yet." },
  { t: "Publisher running", d: "The team's publisher writes the newest posted batch and Ethereum finality to the beacon about every ten minutes. Script ready, not running yet." },
  { t: "Seven days of real checkpoints", d: "Stage 1 is done when the beacon holds at least seven days of real Posted and Final checkpoints, the board stats come from that data, and the site has logged at least 100 traces." },
];

const PLANNED = [
  { t: "\"Your tx is final\" notifications", d: "Watch a hash and get told when its batch is final. Concept; would use the $STLX token." },
  { t: "Trace API with higher limits", d: "Bulk traces for desks and bots. Concept; would be paid in $STLX. Single traces on the site stay free." },
  { t: "Longer history", d: "Per-day posting and finality statistics over weeks, from stored readings." },
];

function List({ items, label }: { items: { t: string; d: string }[]; label: string }) {
  return (
    <ul className="grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3">
      {items.map((i, k) => (
        <li key={i.t} className="sx-card flex min-h-[200px] flex-col p-5" data-reveal style={{ ["--i" as string]: k }}>
          <span className="sx-badge self-start">{label}</span>
          <h3 className="mt-6 text-[24px] leading-[1.15] tracking-[-0.02em]">{i.t}</h3>
          <p className="mt-3 text-[16px] leading-[1.35] text-[var(--color-muted)]">{i.d}</p>
        </li>
      ))}
    </ul>
  );
}

export default function RoadmapPage() {
  return (
    <>
      <PageHero eyebrow="Roadmap" title="What runs today, what is planned" lede="Planned means planned: not built, no date promised." />
      <Block title="Running now">
        <List items={NOW} label="running" />
      </Block>
      <Block title="Stage 1, in progress">
        <List items={STAGE1} label="in progress" />
      </Block>
      <Block title="Stage 2, planned" className="mb-12">
        <List items={PLANNED} label="planned" />
      </Block>
    </>
  );
}
