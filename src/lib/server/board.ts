import "server-only";
import { SEL, epochFinalityEstimate, ethFinalized, ethHead, inboxLogs, lastPostedBlock, logBatch, rhBlock } from "@/lib/settle";
import { NODE_INTERFACE } from "@/config/chainfacts";
import { cacheGet, cacheSet } from "@/lib/server/cache";
import { rhBatchStrict, serverIo } from "@/lib/server/io";
import { median } from "@/lib/stats";
import { rememberHour } from "@/lib/server/history";

/*
 * The posting board: how far Ethereum is behind Robinhood Chain right now, and what recent batches looked like. Everything is
 * read live (cached 30 s, one refresh at a time per process):
 *   - Robinhood Chain head and the newest block already in a posted batch (NodeInterface confirmations > 0);
 *   - the SequencerInbox's SequencerBatchDelivered logs over the last 1,000 Ethereum blocks (about 3.3 hours);
 *   - for the newest batches, the Robinhood Chain block range of each batch (NodeInterface, searched 16 points per request,
 *     cached per batch because a posted batch never changes), and the times of its first and last block;
 *   - Ethereum's finalized block.
 * Stats are medians over those batches, computed here from the data shown; nothing is assumed.
 */

export type BatchRow = {
  batch: number;
  parentBlock: number;
  parentTxHash: string;
  parentTime: number;
  final: boolean;
  finalEstimate: number;
  rhFrom: number | null;
  rhTo: number | null;
  firstTime: number | null;
  lastTime: number | null;
  /** Ethereum time minus the batch's first (oldest) block time: the longest any transaction in it waited. */
  waitOldest: number | null;
  /** Ethereum time minus the batch's last block time: the shortest wait in it. */
  waitNewest: number | null;
};

export type Board = {
  readAt: number;
  rh: { head: number; headTime: number };
  lastPosted: { block: number; batch: number; timestamp: number } | null;
  /** Seconds between the Robinhood Chain head and the newest posted block. */
  lagSec: number | null;
  lagBlocks: number | null;
  eth: { head: number; headTime: number | null; finalized: { number: number; timestamp: number } | null; finalityLagSec: number | null };
  window: { fromBlock: number; toBlock: number; batches: number; perHour: number | null };
  batches: BatchRow[];
  stats: { batchesUsed: number; medianWaitOldest: number | null; medianWaitNewest: number | null; medianToFinal: number | null; medianInterval: number | null };
};

const DETAIL = 16;
const LOG_SPAN = 1_000;
let inflight: Promise<Board> | null = null;
const g = globalThis as unknown as { __settlixBoard?: { at: number; value: Board } };

export async function getBoard(): Promise<Board> {
  const hit = g.__settlixBoard;
  if (hit && Date.now() - hit.at < 30_000) return hit.value;
  inflight ??= build()
    .then((value) => {
      g.__settlixBoard = { at: Date.now(), value };
      void rememberHour(value).catch(() => undefined);
      return value;
    })
    .finally(() => {
      inflight = null;
    });
  try {
    return await inflight;
  } catch (e) {
    if (hit) return hit.value; // serve the last good board rather than nothing
    throw e;
  }
}

const word = (n: number) => n.toString(16).padStart(64, "0");
const hex = (n: number) => `0x${n.toString(16)}`;

/** findBatchContainingBlock at many posted blocks in one request. */
async function batchesAt(blocks: number[]): Promise<number[]> {
  const out = await rhBatchStrict<string>(blocks.map((b) => ({ method: "eth_call", params: [{ to: NODE_INTERFACE, data: SEL.findBatchContainingBlock + word(b) }, "latest"] })));
  return out.map((x) => Number(BigInt(x)));
}

/** Last block of `batch` in [lo, hi] (all posted), 16 probes per request. Cached forever: a posted batch never changes. */
export async function upToOf(batch: number, lo: number, hi: number): Promise<number | null> {
  const key = `upto:${batch}`;
  const c = await cacheGet(key);
  if (c) return Number(c);
  let a = lo;
  let b = hi;
  for (let round = 0; round < 8 && b - a > 0; round++) {
    const step = Math.max(1, Math.ceil((b - a) / 16));
    const points: number[] = [];
    for (let p = a + step; p < b; p += step) points.push(p);
    points.push(b);
    const got = await batchesAt(points);
    let newA = a;
    let newB = b;
    for (let i = 0; i < points.length; i++) {
      if (got[i] <= batch) newA = points[i];
      else {
        newB = points[i] - 1;
        break;
      }
    }
    a = newA;
    b = Math.max(newA, newB);
    if (step === 1) break;
  }
  const [check] = await batchesAt([a]);
  if (check !== batch) return null;
  await cacheSet(key, String(a), 30 * 86_400);
  return a;
}

async function build(): Promise<Board> {
  const io = serverIo;
  const readAt = Date.now();
  const head = await rhBlock(io, "latest");
  if (!head) throw new Error("No Robinhood Chain head");
  const [lastPosted, eHead, finalized] = await Promise.all([lastPostedBlock(io, head.number, 30_000), ethHead(io), ethFinalized(io)]);
  const eHeadBlock = (await io.eth("eth_getBlockByNumber", [hex(eHead), false])) as { timestamp: string } | null;
  const eHeadTime = eHeadBlock ? Number(BigInt(eHeadBlock.timestamp)) : null;

  const fromBlock = eHead - LOG_SPAN + 1;
  const logs = await inboxLogs(io, fromBlock, eHead);
  logs.sort((x, y) => logBatch(x) - logBatch(y));
  const newest = logs.slice(-DETAIL - 1);
  const times = await Promise.all(newest.map((l) => io.eth("eth_getBlockByNumber", [l.blockNumber, false]) as Promise<{ timestamp: string } | null>));

  const rows: BatchRow[] = [];
  let prevUpTo: number | null = null;
  const cap = lastPosted?.block ?? head.number;
  for (let i = 0; i < newest.length; i++) {
    const l = newest[i];
    const batch = logBatch(l);
    const parentBlock = Number(BigInt(l.blockNumber));
    const parentTime = times[i] ? Number(BigInt(times[i]!.timestamp)) : NaN;
    let upTo: number | null = null;
    if (lastPosted && batch <= lastPosted.batch) {
      const lo: number = prevUpTo ?? Math.max(0, cap - 30_000);
      const hi: number = Math.min(cap, (prevUpTo ?? lo) + (prevUpTo === null ? 30_000 : 8_000));
      upTo = await upToOf(batch, lo, hi).catch(() => null);
    }
    const row: BatchRow = {
      batch,
      parentBlock,
      parentTxHash: l.transactionHash,
      parentTime,
      final: finalized !== null && parentBlock <= finalized.number,
      finalEstimate: epochFinalityEstimate(parentTime),
      rhFrom: prevUpTo !== null && upTo !== null ? prevUpTo + 1 : null,
      rhTo: upTo,
      firstTime: null,
      lastTime: null,
      waitOldest: null,
      waitNewest: null,
    };
    if (i > 0) rows.push(row); // the first one only gives the start of the next range
    prevUpTo = upTo;
  }
  // first/last block times of each detailed batch, one request
  const need = rows.filter((r) => r.rhFrom !== null && r.rhTo !== null);
  if (need.length) {
    const blocks = await rhBatchStrict<{ timestamp: string }>(need.flatMap((r) => [r.rhFrom!, r.rhTo!].map((n) => ({ method: "eth_getBlockByNumber", params: [hex(n), false] }))));
    need.forEach((r, k) => {
      r.firstTime = Number(BigInt(blocks[2 * k].timestamp));
      r.lastTime = Number(BigInt(blocks[2 * k + 1].timestamp));
      r.waitOldest = r.parentTime - r.firstTime;
      r.waitNewest = r.parentTime - r.lastTime;
    });
  }
  rows.reverse(); // newest first

  const intervals: number[] = [];
  for (let i = 1; i < newest.length; i++) if (times[i] && times[i - 1]) intervals.push(Number(BigInt(times[i]!.timestamp)) - Number(BigInt(times[i - 1]!.timestamp)));
  const fromTimeBlock = (await io.eth("eth_getBlockByNumber", [hex(fromBlock), false])) as { timestamp: string } | null;
  const hours = fromTimeBlock && eHeadTime !== null ? (eHeadTime - Number(BigInt(fromTimeBlock.timestamp))) / 3600 : null;

  return {
    readAt,
    rh: { head: head.number, headTime: head.timestamp },
    lastPosted,
    lagSec: lastPosted ? head.timestamp - lastPosted.timestamp : null,
    lagBlocks: lastPosted ? head.number - lastPosted.block : null,
    eth: { head: eHead, headTime: eHeadTime, finalized: finalized ? { number: finalized.number, timestamp: finalized.timestamp } : null, finalityLagSec: finalized && eHeadTime !== null ? eHeadTime - finalized.timestamp : null },
    window: { fromBlock, toBlock: eHead, batches: logs.length, perHour: logs.length && hours ? Math.round((logs.length / hours) * 10) / 10 : null },
    batches: rows,
    stats: {
      batchesUsed: need.length,
      medianWaitOldest: median(need.map((r) => r.waitOldest!)),
      medianWaitNewest: median(need.map((r) => r.waitNewest!)),
      medianToFinal: median(rows.map((r) => r.finalEstimate - r.parentTime)),
      medianInterval: median(intervals),
    },
  };
}
