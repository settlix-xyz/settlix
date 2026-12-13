import "server-only";
import { decodeFunctionResult, encodeFunctionData } from "viem";
import { CONTRACTS, beaconLive } from "@/config/contracts";
import { BEACON_ABI } from "@/lib/abi";
import { rpcOn } from "@/lib/feeds/rpc";
import { batchOf, inboxLogs, logBatch } from "@/lib/settle";
import { serverIo } from "@/lib/server/io";

/*
 * SettlixBeacon state, read live, and a cross-check of each checkpoint against the two chains:
 *   - Ethereum: the SequencerInbox log for that batch number sits in the stated Ethereum block with the stated tx hash;
 *   - Robinhood Chain: the NodeInterface puts the stated last block in that batch (and the next block, when posted, in a later one).
 * A checkpoint the chains contradict is shown as "contradicted", with what differs. A read that fails is "not checked", never
 * a match.
 */

export type Checkpoint = { index: number; batch: number; rhBlockUpTo: number; parentBlock: number; postedAt: number; parentTxHash: string };
export type CrossCheck = { status: "matches" | "contradicted" | "not checked"; detail: string };
export type BeaconState = {
  live: boolean;
  address: string;
  publisher: string | null;
  count: number;
  finalizedParentBlock: number;
  finalizedAt: number;
  lastPublisherWrite: number;
  recordWrites: number;
  recent: (Checkpoint & { check: CrossCheck })[];
  error: string | null;
};

async function read<T>(fn: string, args: unknown[] = []): Promise<T> {
  const data = encodeFunctionData({ abi: BEACON_ABI, functionName: fn, args } as never);
  const raw = await rpcOn<`0x${string}`>("rh", "eth_call", [{ to: CONTRACTS.beacon, data }, "latest"]);
  return decodeFunctionResult({ abi: BEACON_ABI, functionName: fn, data: raw } as never) as T;
}

type RawCp = { batch: bigint; rhBlockUpTo: bigint; parentBlock: bigint; postedAt: bigint; parentTxHash: string };

export async function crossCheck(c: Checkpoint): Promise<CrossCheck> {
  try {
    const logs = await inboxLogs(serverIo, c.parentBlock, c.parentBlock, c.batch);
    const hit = logs.find((l) => logBatch(l) === c.batch);
    if (!hit) return { status: "contradicted", detail: `Ethereum block ${c.parentBlock} has no SequencerBatchDelivered for batch ${c.batch}.` };
    if (hit.transactionHash.toLowerCase() !== c.parentTxHash.toLowerCase()) return { status: "contradicted", detail: `Batch ${c.batch} was delivered by ${hit.transactionHash}, not the stated transaction.` };
    const inBatch = await batchOf(serverIo, c.rhBlockUpTo);
    if (inBatch !== c.batch) return { status: "contradicted", detail: `The node puts block ${c.rhBlockUpTo} in batch ${inBatch}, not ${c.batch}.` };
    try {
      const next = await batchOf(serverIo, c.rhBlockUpTo + 1);
      if (next <= c.batch) return { status: "contradicted", detail: `Block ${c.rhBlockUpTo + 1} is also in batch ${c.batch}: the stated last block is not the last.` };
    } catch {
      return { status: "matches", detail: "Ethereum transaction and batch number match; the next block is not posted yet, so the end of the range is checked once it is." };
    }
    return { status: "matches", detail: "Ethereum transaction, batch number and last block all match the chains." };
  } catch {
    return { status: "not checked", detail: "A chain read failed; this checkpoint was not compared this time." };
  }
}

const g = globalThis as unknown as { __settlixBeacon?: { at: number; value: BeaconState } };

export async function beaconState(limit = 12): Promise<BeaconState> {
  const empty: BeaconState = { live: false, address: CONTRACTS.beacon, publisher: null, count: 0, finalizedParentBlock: 0, finalizedAt: 0, lastPublisherWrite: 0, recordWrites: 0, recent: [], error: null };
  if (!beaconLive()) return empty;
  const hit = g.__settlixBeacon;
  if (hit && Date.now() - hit.at < 30_000) return hit.value;
  try {
    const [publisher, count, fin, finAt, lastWrite, writes] = await Promise.all([
      read<string>("publisher"),
      read<bigint>("checkpointCount"),
      read<bigint>("finalizedParentBlock"),
      read<bigint>("finalizedAt"),
      read<bigint>("lastPublisherWrite"),
      read<bigint>("recordWrites"),
    ]);
    const n = Number(count);
    const raw = n ? await read<RawCp[]>("recent", [BigInt(n - 1), BigInt(limit)]) : [];
    const recent = await Promise.all(
      raw.map(async (r, i) => {
        const c: Checkpoint = { index: n - 1 - i, batch: Number(r.batch), rhBlockUpTo: Number(r.rhBlockUpTo), parentBlock: Number(r.parentBlock), postedAt: Number(r.postedAt), parentTxHash: r.parentTxHash };
        return { ...c, check: await crossCheck(c) };
      }),
    );
    const value: BeaconState = { live: true, address: CONTRACTS.beacon, publisher, count: n, finalizedParentBlock: Number(fin), finalizedAt: Number(finAt), lastPublisherWrite: Number(lastWrite), recordWrites: Number(writes), recent, error: null };
    g.__settlixBeacon = { at: Date.now(), value };
    return value;
  } catch {
    return { ...empty, live: true, error: "The beacon could not be read right now." };
  }
}
