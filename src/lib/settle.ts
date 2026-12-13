/*
 * The settlement trace of a Robinhood Chain transaction, computed from two chains. Isomorphic: the browser and the server pass
 * their own JSON-RPC callers (io.rh for Robinhood Chain, io.eth for Ethereum), so the one-click check in the browser and the
 * server pages run the same code.
 *
 * Stage 1, sequenced: the transaction's Robinhood Chain block (receipt + block timestamp).
 * Stage 2, posted:    NodeInterface.findBatchContainingBlock(block) names the sequencer batch; the Ethereum transaction that
 *                     delivered that batch is the SequencerBatchDelivered(batch, ...) log of the rollup's SequencerInbox.
 * Stage 3, final:     that Ethereum block is at or below Ethereum's "finalized" block.
 *
 * Every address and selector here was read from the chains on 14 Dec 2026 (referensi/REVIEW.txt).
 */
import { ETH_FINALITY, NODE_INTERFACE, RH_BATCH_FACTS, SEQUENCER_INBOX, BATCH_DELIVERED_TOPIC } from "@/config/chainfacts";

export type Caller = (method: string, params: unknown[]) => Promise<unknown>;
export type Io = { rh: Caller; eth: Caller };

export const SEL = {
  findBatchContainingBlock: "0x81f1adaf",
  getL1Confirmations: "0xe5ca238c",
} as const;

export const HASH = /^0x[0-9a-fA-F]{64}$/;
const hex = (n: number | bigint) => `0x${BigInt(n).toString(16)}`;
const word = (n: number | bigint) => BigInt(n).toString(16).padStart(64, "0");
const num = (h: unknown) => (typeof h === "string" && /^0x[0-9a-fA-F]+$/.test(h) ? Number(BigInt(h)) : NaN);

export type BlockInfo = { number: number; hash: string; timestamp: number; l1BlockNumber: number; txCount: number };
export type BatchTx = { batch: number; parentBlock: number; parentTxHash: string; parentTime: number | null };
export type Finalized = { number: number; timestamp: number; hash: string };

export type Trace = {
  tx: string;
  found: boolean;
  status: "success" | "reverted" | null;
  from: string | null;
  to: string | null;
  block: BlockInfo | null;
  /** null = not posted yet (the node has no batch for the block). */
  batch: number | null;
  confirmations: number | null;
  posted: BatchTx | null;
  /** True once the batch's Ethereum block is at or below Ethereum's finalized block. */
  final: boolean;
  finalized: Finalized | null;
  /** Expected finality time from Ethereum's epoch rule (estimate; the "final" flag above is the measured fact). */
  finalEstimate: number | null;
  /** Read time (ms since epoch) of this trace. */
  readAt: number;
  notes: string[];
};

/** Unix seconds of Ethereum slot 0 and the slot length (beacon chain constants). */
export const ETH_GENESIS = 1_606_824_023;
export const SLOT_SECONDS = 12;
export const SLOTS_PER_EPOCH = 32;

/**
 * When an Ethereum block at `timestamp` is normally finalized: it is an ancestor of the next epoch's checkpoint, which becomes
 * finalized when the checkpoint after it is justified at the end of the following epoch. That is the start of epoch e + 3 for a
 * block in epoch e, under normal participation. An estimate; the trace's "final" flag comes from the finalized tag.
 */
export function epochFinalityEstimate(timestamp: number): number {
  const slot = Math.floor((timestamp - ETH_GENESIS) / SLOT_SECONDS);
  const epoch = Math.floor(slot / SLOTS_PER_EPOCH);
  return ETH_GENESIS + (epoch + 3) * SLOTS_PER_EPOCH * SLOT_SECONDS;
}

export async function rhBlock(io: Io, tag: number | "latest"): Promise<BlockInfo | null> {
  const b = (await io.rh("eth_getBlockByNumber", [tag === "latest" ? "latest" : hex(tag), false])) as {
    number: string;
    hash: string;
    timestamp: string;
    l1BlockNumber?: string;
    transactions?: unknown[];
  } | null;
  if (!b) return null;
  return { number: num(b.number), hash: b.hash, timestamp: num(b.timestamp), l1BlockNumber: num(b.l1BlockNumber), txCount: b.transactions?.length ?? 0 };
}

/**
 * Batch number containing a Robinhood Chain block that is known to be posted. Throws on any failure: a failed read is never
 * taken to mean "no batch" (the node answers a block that is not posted yet with a bare error, which looks like an outage).
 */
export async function batchOf(io: Io, block: number): Promise<number> {
  const out = (await io.rh("eth_call", [{ to: NODE_INTERFACE, data: SEL.findBatchContainingBlock + word(block) }, "latest"])) as string;
  const v = num(out);
  if (!Number.isFinite(v)) throw new Error("Unreadable batch number");
  return v;
}

/**
 * Ethereum confirmations of the batch holding this block, from the node. 0 means the block is not in a posted batch yet: this
 * read answers 0 instead of failing, so "not posted" is a value, never inferred from an error.
 */
export async function confirmationsOf(io: Io, blockHash: string): Promise<number> {
  const out = (await io.rh("eth_call", [{ to: NODE_INTERFACE, data: SEL.getL1Confirmations + blockHash.slice(2) }, "latest"])) as string;
  const v = num(out);
  if (!Number.isFinite(v)) throw new Error("Unreadable confirmation count");
  return v;
}

/** Posted state of a block: its batch (null = not posted yet) and confirmations. */
export async function postedState(io: Io, block: { number: number; hash: string }): Promise<{ batch: number | null; confirmations: number }> {
  const confirmations = await confirmationsOf(io, block.hash);
  if (confirmations === 0) return { batch: null, confirmations };
  return { batch: await batchOf(io, block.number), confirmations };
}

type Log = { address: string; topics: string[]; data: string; blockNumber: string; transactionHash: string };

/** Ethereum logs of the SequencerInbox, in windows the public endpoints accept. */
export async function inboxLogs(io: Io, from: number, to: number, batch?: number): Promise<Log[]> {
  const out: Log[] = [];
  const step = RH_BATCH_FACTS.logWindow;
  for (let a = from; a <= to; a += step) {
    const b = Math.min(to, a + step - 1);
    const topics: (string | null)[] = [BATCH_DELIVERED_TOPIC];
    if (batch !== undefined) topics.push(`0x${word(batch)}`);
    const logs = (await io.eth("eth_getLogs", [{ address: SEQUENCER_INBOX, fromBlock: hex(a), toBlock: hex(b), topics }])) as Log[] | null;
    if (!Array.isArray(logs)) throw new Error("Ethereum log read failed");
    out.push(...logs);
  }
  return out;
}

export const logBatch = (l: Log) => num(l.topics[1]);

export async function ethBlockTime(io: Io, n: number): Promise<number | null> {
  const b = (await io.eth("eth_getBlockByNumber", [hex(n), false])) as { timestamp: string } | null;
  return b ? num(b.timestamp) : null;
}

export async function ethFinalized(io: Io): Promise<Finalized | null> {
  const b = (await io.eth("eth_getBlockByNumber", ["finalized", false])) as { number: string; timestamp: string; hash: string } | null;
  return b ? { number: num(b.number), timestamp: num(b.timestamp), hash: b.hash } : null;
}

export async function ethHead(io: Io): Promise<number> {
  return num(await io.eth("eth_blockNumber", []));
}

/**
 * Finds the Ethereum transaction of a batch. The node's confirmation count says how many Ethereum blocks ago the batch landed,
 * so the first window is narrow; the search then widens back to the block the sequencer saw when the Robinhood Chain block
 * was made (a batch can never land before it).
 */
export async function findBatchTx(io: Io, batch: number, hint: { confirmations: number | null; l1Seen: number }, head?: number): Promise<BatchTx | null> {
  const top = head ?? (await ethHead(io));
  const tries: [number, number][] = [];
  if (hint.confirmations !== null && hint.confirmations > 0) {
    const est = top - hint.confirmations + 1;
    tries.push([Math.max(hint.l1Seen, est - 12), Math.min(top, est + 12)]);
  }
  tries.push([Math.max(0, hint.l1Seen), top]);
  for (const [a, b] of tries) {
    if (b < a) continue;
    // newest windows first: a batch usually lands soon after its blocks
    const span = RH_BATCH_FACTS.logWindow;
    const floor = Math.max(a, b - RH_BATCH_FACTS.maxSearchBlocks);
    for (let hi = b; hi >= floor; hi -= span) {
      const lo = Math.max(floor, hi - span + 1);
      const logs = await inboxLogs(io, lo, hi, batch);
      const hit = logs.find((l) => logBatch(l) === batch);
      if (hit) {
        const parentBlock = num(hit.blockNumber);
        return { batch, parentBlock, parentTxHash: hit.transactionHash, parentTime: await ethBlockTime(io, parentBlock) };
      }
    }
  }
  return null;
}

export async function traceTx(io: Io, tx: string): Promise<Trace> {
  const readAt = Date.now();
  const base: Trace = { tx, found: false, status: null, from: null, to: null, block: null, batch: null, confirmations: null, posted: null, final: false, finalized: null, finalEstimate: null, readAt, notes: [] };
  if (!HASH.test(tx)) return { ...base, notes: ["Not a transaction hash (0x followed by 64 hex characters)."] };
  const receipt = (await io.rh("eth_getTransactionReceipt", [tx])) as { blockNumber: string; status: string; from: string; to: string | null } | null;
  if (!receipt) return { ...base, notes: ["Robinhood Chain has no receipt for this hash: it is unknown, pending, or on another chain."] };
  const block = await rhBlock(io, num(receipt.blockNumber));
  const t: Trace = { ...base, found: true, status: receipt.status === "0x1" ? "success" : "reverted", from: receipt.from, to: receipt.to, block };
  if (!block) return { ...t, notes: ["The block of this transaction could not be read."] };
  const state = await postedState(io, block);
  t.batch = state.batch;
  t.confirmations = state.confirmations;
  if (t.batch === null) {
    t.notes.push("The node reports 0 Ethereum confirmations for this block: the sequencer has accepted it, it is not in a batch on Ethereum yet.");
    return t;
  }
  const [head, finalized] = await Promise.all([ethHead(io), ethFinalized(io)]);
  t.finalized = finalized;
  t.posted = await findBatchTx(io, t.batch, { confirmations: t.confirmations, l1Seen: block.l1BlockNumber }, head);
  if (!t.posted) {
    t.notes.push(`The node names batch ${t.batch}, but its Ethereum transaction was not found in the searched range.`);
    return t;
  }
  t.final = finalized !== null && t.posted.parentBlock <= finalized.number;
  if (t.posted.parentTime !== null) t.finalEstimate = epochFinalityEstimate(t.posted.parentTime);
  return t;
}

/** Highest Robinhood Chain block already in a posted batch, searched between hi - span (assumed posted) and hi. */
export async function lastPostedBlock(io: Io, hi: number, span = 20_000): Promise<{ block: number; batch: number; timestamp: number } | null> {
  const isPosted = async (n: number) => {
    const b = await rhBlock(io, n);
    if (!b) throw new Error(`Block ${n} unreadable`);
    return { posted: (await confirmationsOf(io, b.hash)) > 0, timestamp: b.timestamp };
  };
  let lo = Math.max(0, hi - span);
  const first = await isPosted(lo);
  if (!first.posted) return null;
  let loTime = first.timestamp;
  let top = hi;
  while (lo < top) {
    const mid = Math.floor((lo + top + 1) / 2);
    const p = await isPosted(mid);
    if (p.posted) {
      lo = mid;
      loTime = p.timestamp;
    } else top = mid - 1;
  }
  return { block: lo, batch: await batchOf(io, lo), timestamp: loTime };
}

/**
 * Last Robinhood Chain block in `batch`, searched between lo (a block in this batch or an earlier one) and hi (a posted block).
 * Every block in [lo, hi] is posted, so every read must answer; a failure throws.
 */
export async function batchUpTo(io: Io, batch: number, lo: number, hi: number): Promise<number | null> {
  let a = lo;
  let b = hi;
  while (a < b) {
    const mid = Math.floor((a + b + 1) / 2);
    const x = await batchOf(io, mid);
    if (x <= batch) a = mid;
    else b = mid - 1;
  }
  const check = await batchOf(io, a);
  return check === batch ? a : null;
}

export const fmtUtc = (unix: number | null) => (unix === null || !Number.isFinite(unix) ? "—" : new Date(unix * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC");

export function duration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return "—";
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export { ETH_FINALITY };
