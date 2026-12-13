/* The publisher's read and planning step, shared by publisher.mts and the local end-to-end setup. Reads only. */
import { encodeFunctionData, decodeFunctionResult, type Abi, type Hex } from "viem";
import { io } from "../scripts/lib/io-node.mjs";
import { batchUpTo, confirmationsOf, ethFinalized, findBatchTx, lastPostedBlock, rhBlock, type Io } from "../src/lib/settle.ts";
import abiJson from "../src/lib/contracts/beacon-abi.json" with { type: "json" };

export const ABI = abiJson as Abi;
export const IO = io as unknown as Io;
const MAX_BATCH_GAP = 5_000;
export const isAddr = (v: string) => /^0x[0-9a-f]{40}$/.test(v);

export type Last = { count: number; batch: number; rhBlockUpTo: number; parentBlock: number; finalized: number };

async function callOn<T>(rh: Io["rh"], beacon: string, fn: string, args: unknown[] = []): Promise<T> {
  const data = encodeFunctionData({ abi: ABI, functionName: fn, args } as never);
  const raw = (await rh("eth_call", [{ to: beacon, data }, "latest"])) as Hex;
  return decodeFunctionResult({ abi: ABI, functionName: fn, data: raw } as never) as T;
}

export async function beaconLast(beacon: string, rh: Io["rh"] = IO.rh): Promise<Last> {
  if (!isAddr(beacon)) return { count: 0, batch: 0, rhBlockUpTo: 0, parentBlock: 0, finalized: 0 };
  const [c, count] = await callOn<[{ batch: bigint; rhBlockUpTo: bigint; parentBlock: bigint }, bigint]>(rh, beacon, "latest");
  const fin = await callOn<bigint>(rh, beacon, "finalizedParentBlock");
  return { count: Number(count), batch: Number(c.batch), rhBlockUpTo: Number(c.rhBlockUpTo), parentBlock: Number(c.parentBlock), finalized: Number(fin) };
}

export type Plan = { items: { batch: number; rhBlockUpTo: number; parentBlock: number; parentTxHash: Hex }[]; finalBlock: number; finalHash: Hex; notes: string[] };

/** What one round would write, checked against the same rules the contract enforces. */
export async function plan(last: Last, back = 0): Promise<Plan> {
  const notes: string[] = [];
  const zero = `0x${"0".repeat(64)}` as Hex;
  const out: Plan = { items: [], finalBlock: 0, finalHash: zero, notes };
  const head = await rhBlock(IO, "latest");
  if (!head) throw new Error("Robinhood Chain head unreadable");
  const seen = head.l1BlockNumber; // the contract's block.number: the Ethereum block the sequencer has seen
  let lp = await lastPostedBlock(IO, head.number - back, 30_000);
  if (lp && back > 0) {
    // Searching below the head returns the search ceiling, not the end of its batch: find the batch's real last block.
    const top = await lastPostedBlock(IO, head.number, 30_000);
    const end = top ? await batchUpTo(IO, lp.batch, lp.block, top.block) : null;
    const endBlock = end === null ? null : await rhBlock(IO, end);
    lp = end === null || !endBlock ? null : { block: end, batch: lp.batch, timestamp: endBlock.timestamp };
  }
  if (!lp) notes.push("no posted block found in the last 30,000 blocks");
  else if (lp.batch <= last.batch) notes.push(`batch ${lp.batch} is already on the beacon`);
  else if (last.count > 0 && lp.batch - last.batch > MAX_BATCH_GAP) notes.push(`batch gap ${lp.batch - last.batch} is over ${MAX_BATCH_GAP}; deploy-time limit, needs an intermediate batch`);
  else {
    const blk = await rhBlock(IO, lp.block);
    if (!blk) throw new Error("posted block unreadable");
    const conf = await confirmationsOf(IO, blk.hash);
    const tx = await findBatchTx(IO, lp.batch, { confirmations: conf, l1Seen: blk.l1BlockNumber });
    if (!tx) notes.push(`Ethereum transaction of batch ${lp.batch} not found`);
    else if (tx.parentBlock > seen) notes.push(`batch ${lp.batch} is in Ethereum block ${tx.parentBlock}; the sequencer has seen ${seen}; next round`);
    else if (tx.parentBlock < last.parentBlock || lp.block <= last.rhBlockUpTo) notes.push("would go backwards; skipped");
    else out.items.push({ batch: lp.batch, rhBlockUpTo: lp.block, parentBlock: tx.parentBlock, parentTxHash: tx.parentTxHash as Hex });
  }
  const fin = await ethFinalized(IO);
  if (fin) {
    let n = Math.min(fin.number, seen);
    let hash = fin.hash as Hex;
    if (n !== fin.number) {
      const b = (await IO.eth("eth_getBlockByNumber", [`0x${n.toString(16)}`, false])) as { hash: Hex } | null;
      if (!b) n = 0;
      else hash = b.hash;
    }
    if (n > last.finalized) {
      out.finalBlock = n;
      out.finalHash = hash;
    } else notes.push(`finality ${n} is not after ${last.finalized}`);
  }
  return out;
}

export function syncCalldata(p: Plan): Hex {
  const items = p.items.map((i) => ({ batch: BigInt(i.batch), rhBlockUpTo: BigInt(i.rhBlockUpTo), parentBlock: BigInt(i.parentBlock), parentTxHash: i.parentTxHash }));
  return encodeFunctionData({ abi: ABI, functionName: "sync", args: [items, BigInt(p.finalBlock), p.finalHash] } as never);
}

