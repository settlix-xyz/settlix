import { BRAND, CHAIN } from "@/config/brand";
import { CONFIRM_PERIOD_BLOCKS, ETH_FINALITY, NODE_INTERFACE, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { PARAMS, POWERS } from "@/config/contracts";
import { LIMITS, NOT_A_GUARANTEE } from "@/lib/copy";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";

export const metadata = pageMeta({ path: "/method", title: `Method | ${BRAND.name}`, description: "How SETTLIX reads each stage of a Robinhood Chain transaction, what the SettlixBeacon contract can and cannot check, and the limits." });

const code = "sx-mono text-[15px] bg-[#f0f0f0] rounded px-1.5 py-0.5 [overflow-wrap:anywhere]";

export default function MethodPage() {
  return (
    <>
      <PageHero eyebrow="Method" title="How each value is read" lede="Three stages, two chains, every input public. If a number below looks wrong, these are the calls to repeat." />
      <Block id="batch" title="1. Which batch holds a block">
        <div className="sx-body grid max-w-[1000px] gap-4">
          <p>
            The transaction receipt gives the {CHAIN.name} block. Its hash goes to the node&apos;s NodeInterface at <span className={code}>{NODE_INTERFACE}</span>: <span className={code}>getL1Confirmations(bytes32)</span> answers how many Ethereum blocks have passed since the batch holding the block was posted. Zero means it is not posted yet.
          </p>
          <p>
            When it is posted, <span className={code}>findBatchContainingBlock(uint64)</span> answers the batch number. Both are read-only calls to the {CHAIN.name} node; nobody writes them.
          </p>
        </div>
      </Block>
      <Block id="inbox" title="2. Finding the Ethereum transaction">
        <div className="sx-body grid max-w-[1000px] gap-4">
          <p>
            Each batch reaches Ethereum as a transaction to the rollup&apos;s SequencerInbox <span className={code}>{SEQUENCER_INBOX}</span>, which emits <span className={code}>SequencerBatchDelivered</span> with the batch number as its first indexed topic.
          </p>
          <p>The confirmations count tells roughly which Ethereum block to look in, so the search starts there (a few dozen blocks) and widens in 1,000-block windows if needed. The match is exact: same batch number, same inbox.</p>
        </div>
      </Block>
      <Block id="final" title="3. What final means here">
        <div className="sx-body grid max-w-[1000px] gap-4">
          <p>{ETH_FINALITY.rule} The batch&apos;s Ethereum block is compared with that block number.</p>
          <p>
            Before that, the page shows an expected time: Ethereum finalizes an epoch (32 slots of 12 seconds) about two epochs after it ends, so a block in epoch e is usually final at the start of epoch e + 3. That time is an estimate and is labelled so; the final flag itself only comes from Ethereum.
          </p>
        </div>
      </Block>
      <Block id="window" title="4. The withdrawal window is separate">
        <p className="sx-body max-w-[1000px]">
          Moving funds from {CHAIN.name} back to Ethereum goes through the rollup&apos;s challenge window: the rollup at <span className={code}>{ROLLUP}</span> answers <span className={code}>confirmPeriodBlocks() = {CONFIRM_PERIOD_BLOCKS.toLocaleString("en-US")}</span> Ethereum blocks, about 6.4 days. A final batch does not shorten it, and {BRAND.name} does not track withdrawals.
        </p>
      </Block>
      <Block id="beacon" title="5. What the beacon can check">
        <div className="sx-body grid max-w-[1000px] gap-4">
          <p>
            SettlixBeacon keeps checkpoints on {CHAIN.name}: batch number, the last {CHAIN.name} block in it, the Ethereum block and transaction that delivered it, and how far Ethereum has finalized. A contract on {CHAIN.name} cannot read Ethereum, so what it can check is limited to ordering and existence:
          </p>
          <ul className="grid list-disc gap-2 pl-6">
            <li>batch numbers, block ranges and Ethereum blocks only move forward; nothing is edited or deleted;</li>
            <li>a checkpoint cannot name a {CHAIN.name} block that does not exist yet (ArbSys) or an Ethereum block newer than the one the sequencer has seen;</li>
            <li>the batch number cannot jump by more than {PARAMS.maxBatchGap.toLocaleString("en-US")} at once;</li>
            <li>finality only moves forward and never past what the sequencer has seen.</li>
          </ul>
          <p>Everything else is the publisher&apos;s statement. That is why every checkpoint carries the Ethereum transaction hash, and why /batches compares each checkpoint with Ethereum and the node.</p>
          <p>Recording: anyone can call record, recordWithHint or recordMany for a block. The stage comes from the checkpoints; a wrong hint reverts; records only move up (Posted, then Final), and there is no time window, so an early Posted record can never block a later Final one. If the {CHAIN.name} head cannot be read inside a call, the whole call reverts instead of treating the block as absent.</p>
          <h3 className="sx-h3 mt-6">Who can do what</h3>
          <ul className="grid list-disc gap-2 pl-6">
            {POWERS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </Block>
      <Block id="lag" title="6. How the lag numbers are made">
        <div className="sx-body grid max-w-[1000px] gap-4">
          <p>The board reads the SequencerBatchDelivered logs of the last 1,000 Ethereum blocks (about 3.3 hours), then for the 16 newest batches asks the node for the block range of each (a posted batch never changes, so ranges are cached) and the times of its first and last block.</p>
          <p>Wait of the oldest block = Ethereum block time of the batch transaction minus the time of the batch&apos;s first block. Medians are over those batches at that moment. &ldquo;Not on Ethereum yet&rdquo; = head time minus the time of the newest posted block.</p>
          <p>The hourly history keeps the first board read of each UTC hour. Hours without a visit stay empty; nothing is filled in.</p>
        </div>
      </Block>
      <Block id="limits" title="Limits" className="mb-12">
        <ul className="sx-body grid max-w-[1000px] list-disc gap-2 pl-6">
          {LIMITS.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <p className="sx-note mt-6 max-w-[900px]">{NOT_A_GUARANTEE}</p>
      </Block>
    </>
  );
}
