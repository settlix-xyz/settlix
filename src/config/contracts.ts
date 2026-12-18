import { isAddress } from "@/config/brand";
import { ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { PUBLISHER_CADENCE } from "@/config/publisher";

/*
 * SettlixBeacon on Robinhood Chain. Deployed 18 Dec 2026: the address, deploy block and deploy transaction live here
 * (one place); every page, /api/proof and llms.txt read them. Until the address is set, pages say "not deployed yet" and the
 * record button stays disabled. Every trace on the site still reads both chains live without the beacon.
 *
 * Constructor parameters, fixed at deploy (reasons in the README, "Contracts"):
 *   publisher       the team's publisher key (owner chooses; the only address that can write checkpoints and finality)
 *   sequencerInbox  0xbd0d173eeb87d57a09521c24388a12789f33ba96  Robinhood Chain's SequencerInbox on Ethereum (reference)
 *   rollup          0x23a19d23e89166adedbdcb432518ab01e4272d94  Robinhood Chain's rollup on Ethereum (chainId() = 4663)
 *   parentChainId   1
 */
export const DEPLOYED = {
  beacon: "0x3ac4e29bf771bdd03e0da2df9611f84e59acd7b5" as string,
  deployBlock: 141065555,
  deployTx: "0x733a410b005ff753eb0d4b90e1aad2acfaf9caaaceb67ab07f52f616d3bcf1a3" as string,
  publisher: "0x51e21355b7c0bc9e30f38ed200bbf0044b4ec5de" as string,
};

export const PARAMS = {
  sequencerInbox: SEQUENCER_INBOX,
  rollup: ROLLUP,
  parentChainId: 1,
  maxBatchGap: 5_000,
  maxSync: 64,
  maxRecordMany: 64,
} as const;

/** Local end-to-end runs (anvil, RPC on 127.0.0.1) may point the site at their own deployment. Ignored on any other RPC. */
const LOCAL_RPC = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL ?? "");
const localBeacon = LOCAL_RPC ? (process.env.NEXT_PUBLIC_SETTLIX_LOCAL_BEACON ?? "") : "";

export const CONTRACTS = {
  beacon: (isAddress(localBeacon) ? localBeacon : DEPLOYED.beacon).toLowerCase() as `0x${string}` | "",
  deployBlock: isAddress(localBeacon) ? Number(process.env.NEXT_PUBLIC_SETTLIX_LOCAL_BLOCK ?? 0) : DEPLOYED.deployBlock,
};

export const beaconLive = () => isAddress(CONTRACTS.beacon);

export function beaconSentence(): string {
  return beaconLive()
    ? "The SettlixBeacon contract is deployed on Robinhood Chain to keep batch checkpoints; once a checkpoint covers a block, anyone can record its stage there. The checkpoints written so far are listed on /batches."
    : "The SettlixBeacon contract is written and tested but not deployed yet, so no on-chain checkpoint exists; every trace on this site still reads Robinhood Chain and Ethereum live.";
}

/** What each role can do, exactly as the contract enforces it. Used on /method, /evidence, /api/proof and llms.txt. */
export const POWERS: string[] = [
  "The publisher (one key, set at deploy, cannot be changed or removed) is the only address that can append batch checkpoints and move finality. It cannot edit or delete a checkpoint, cannot move anything backwards, cannot name a Robinhood Chain block that does not exist yet or an Ethereum block newer than the one the sequencer has seen, and cannot jump the batch number by more than 5,000 at once.",
  "What the publisher writes is its statement, not something the contract can check on Ethereum. Every checkpoint carries the Ethereum transaction hash of the batch, so anyone can open it and compare; this site does that comparison for every checkpoint it shows.",
  "Anyone can call record, recordWithHint and recordMany. The stage written comes from the checkpoints alone; a caller cannot choose it, and a wrong hint reverts.",
  "There is no owner, no admin, no fee, no pause and no upgrade. If the publisher key stops or misbehaves, the existing checkpoints stay as they are and a new beacon would have to be deployed.",
  `The team runs the publisher. ${PUBLISHER_CADENCE} Traces on this site do not depend on it: they read Robinhood Chain and Ethereum directly.`,
];

/** Team transactions shown on /evidence once they exist: hash + what it proves. Gas is read from each receipt, never typed. */
export const EVIDENCE_TXS: { hash: string; what: string }[] = [
  { hash: "0x733a410b005ff753eb0d4b90e1aad2acfaf9caaaceb67ab07f52f616d3bcf1a3", what: "Deployed SettlixBeacon with the publisher, inbox and rollup listed above." },
];
