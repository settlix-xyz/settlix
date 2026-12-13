/* Shared honest wording. One place, so pages, /api/proof, llms.txt and the README say the same thing. */

export const NOT_A_GUARANTEE =
  "A final result is not a guarantee: it says Ethereum finalized the block that holds the batch, as read at that moment. SETTLIX reads and reports; it does not settle, hold or move anything.";

export const LIMITS: string[] = [
  "SETTLIX reads; it does not guarantee finality. Every stage comes from public chain data read at the time shown.",
  "Posted means the block is inside a sequencer batch that an Ethereum transaction delivered to the rollup's SequencerInbox. Final means that Ethereum block is at or below Ethereum's finalized block.",
  "Withdrawals from Robinhood Chain to Ethereum are a separate matter: the rollup has its own challenge window (confirmPeriodBlocks = 45,818 Ethereum blocks, about 6.4 days) before a withdrawal can be completed. A final batch does not shorten it.",
  "The batch number comes from the Robinhood Chain node (NodeInterface). The Ethereum transaction is found by its SequencerBatchDelivered log. Both can be opened on public explorers.",
  "The expected finality time is an estimate from Ethereum's epoch rule. The final flag itself comes only from Ethereum's finalized block.",
  "The SettlixBeacon checkpoints are written by one publisher key run by the team. The contract cannot read Ethereum, so each checkpoint is the publisher's statement; the site compares every checkpoint it shows with both chains.",
  "Board medians use the newest batches read at that moment, not a long-term average.",
];
