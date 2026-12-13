import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { BRIDGE, CONFIRM_PERIOD_BLOCKS, NODE_INTERFACE, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { CONTRACTS, PARAMS, POWERS, beaconLive, beaconSentence } from "@/config/contracts";
import { LIMITS, NOT_A_GUARANTEE } from "@/lib/copy";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.description} ${beaconSentence()}`,
    "",
    `Chain: ${CHAIN.name} (chain id ${CHAIN.id}), an optimistic rollup that posts its batches to Ethereum.`,
    "",
    "## The three stages",
    "- Sequenced: the Robinhood Chain block that holds the transaction, with its timestamp.",
    `- Posted: the batch that holds that block (NodeInterface ${NODE_INTERFACE}: findBatchContainingBlock; getL1Confirmations = 0 means not posted yet) and the Ethereum transaction that delivered it (SequencerBatchDelivered on SequencerInbox ${SEQUENCER_INBOX}).`,
    "- Final: that Ethereum block is at or below Ethereum's finalized block. The expected time shown before that is an estimate from Ethereum's epoch rule.",
    `- Separate: withdrawals to Ethereum wait the rollup's challenge window (rollup ${ROLLUP}, confirmPeriodBlocks ${CONFIRM_PERIOD_BLOCKS}, about 6.4 days). Bridge: ${BRIDGE}.`,
    "",
    NOT_A_GUARANTEE,
    "",
    "## Contract",
    beaconLive() ? `SettlixBeacon: ${CONTRACTS.beacon}` : "SettlixBeacon: not deployed yet.",
    `Constructor parameters: sequencerInbox ${PARAMS.sequencerInbox}, rollup ${PARAMS.rollup}, parentChainId ${PARAMS.parentChainId}; batch gap cap ${PARAMS.maxBatchGap}; up to ${PARAMS.maxSync} checkpoints per sync and ${PARAMS.maxRecordMany} blocks per recordMany.`,
    "",
    "## Who can do what",
    ...POWERS.map((p) => `- ${p}`),
    "",
    "## Limits",
    ...LIMITS.map((l) => `- ${l}`),
    "",
    "## Pages",
    `- ${BRAND.url}/ : paste a hash; "Trace a real tx" picks a recent final transaction and traces it in the browser, no wallet`,
    `- ${BRAND.url}/tx/<hash> : the three stages for one transaction`,
    `- ${BRAND.url}/board : posting lag and finality lag from the newest batches`,
    `- ${BRAND.url}/batches : newest batches and the beacon's checkpoints, each compared with both chains`,
    `- ${BRAND.url}/method : how each value is read, and limits`,
    `- ${BRAND.url}/evidence : addresses, chain facts, site check counts, team transactions`,
    `- ${BRAND.url}/roadmap : what is live and what is planned`,
    `- ${BRAND.url}/api/proof , /api/trace?tx= , /api/board , /api/beacon , /api/health : JSON`,
    "",
    "## Token",
    TOKEN.isLive ? `${BRAND.symbol}: ${BRAND.ca}` : `${BRAND.symbol}: not launched. Any token using the name before this file shows an address is not ours.`,
    "Tracing transactions is free and needs no token.",
    ...(hasGithub ? ["", `Source: ${BRAND.github}`] : []),
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
