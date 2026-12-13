/*
 * Fixed addresses and constants, read from the chains on 14 Dec 2026 (eth_call / eth_getCode / logs); evidence in
 * referensi/REVIEW.txt. Robinhood Chain (4663) is an Arbitrum Nitro rollup that posts its batches to Ethereum mainnet (1).
 */

/** Nitro NodeInterface (virtual, eth_call only): findBatchContainingBlock(uint64), getL1Confirmations(bytes32). */
export const NODE_INTERFACE = "0x00000000000000000000000000000000000000c8" as const;
/** Nitro ArbSys precompile: arbBlockNumber(). */
export const ARBSYS = "0x0000000000000000000000000000000000000064" as const;

/** Robinhood Chain's SequencerInbox on Ethereum (the rollup's sequencerInbox() answers it). */
export const SEQUENCER_INBOX = "0xbd0d173eeb87d57a09521c24388a12789f33ba96" as const;
/** Robinhood Chain's rollup contract on Ethereum; chainId() answers 4663. */
export const ROLLUP = "0x23a19d23e89166adedbdcb432518ab01e4272d94" as const;
/** The rollup's bridge on Ethereum. */
export const BRIDGE = "0xdf8755334ce7a73ccf6b581c02ea649ae3e864b3" as const;
/** The address that sent the batch transactions read on 14 Dec 2026 (the batch poster; may change). */
export const BATCH_POSTER_SEEN = "0xdaa526086787d9debe1d7f3ffdb1fe50cf8687f4" as const;

/** SequencerBatchDelivered(uint256 indexed batchSequenceNumber, bytes32 indexed beforeAcc, bytes32 indexed afterAcc, bytes32 delayedAcc, uint256 afterDelayedMessagesRead, (uint64,uint64,uint64,uint64) timeBounds, uint8 dataLocation) */
export const BATCH_DELIVERED_TOPIC = "0x7394f4a19a13c7b92b5bb71033245305946ef78452f7b4986ac1390b5df4ebd7" as const;

export const PARENT = { id: 1, name: "Ethereum", explorer: "https://etherscan.io" } as const;

/** The rollup's confirmPeriodBlocks() = 45,818 Ethereum blocks (about 6.4 days at 12 s): the withdrawal challenge window. */
export const CONFIRM_PERIOD_BLOCKS = 45_818;

export const RH_BATCH_FACTS = {
  /** Ethereum log window per request; the public endpoints used accept 1,000 blocks with an address filter. */
  logWindow: 1_000,
  /** How far back from Ethereum's head a batch search goes at most. */
  maxSearchBlocks: 60_000,
} as const;

export const ETH_FINALITY = {
  rule: "An Ethereum block is final once it is at or below the block Ethereum's consensus reports as finalized (the \"finalized\" tag).",
} as const;
