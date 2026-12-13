import { test } from "node:test";
import assert from "node:assert/strict";
import { duration, epochFinalityEstimate, ETH_GENESIS, lastPostedBlock, traceTx, batchUpTo, type Io } from "./settle";
import { SEQUENCER_INBOX } from "@/config/chainfacts";
import { BATCH_DELIVERED_TOPIC } from "@/config/chainfacts";

/*
 * A small model of both chains: Robinhood Chain blocks 1..HEAD, batches of 10 blocks (batch k holds blocks 10k-9..10k),
 * posted up to block POSTED_UP_TO. Batch k landed on Ethereum in block 1000 + k. Ethereum finalized up to FINAL.
 */
const HEAD = 200;
const POSTED_UP_TO = 150;
const ETH_HEAD = 1100;
const FINAL = 1010;
const batchOfBlock = (n: number) => Math.ceil(n / 10);
const h = (n: number) => `0x${n.toString(16)}`;
const word = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;
const bhash = (n: number) => `0x${"b".repeat(56)}${n.toString(16).padStart(8, "0")}`;
const TX_POSTED = `0x${"1".repeat(64)}`;
const TX_FRESH = `0x${"2".repeat(64)}`;

function model(opts: { failNodeInterface?: boolean } = {}): Io & { calls: string[] } {
  const calls: string[] = [];
  const rh = async (method: string, params: unknown[]) => {
    calls.push(method);
    if (method === "eth_getTransactionReceipt") {
      const tx = params[0];
      if (tx === TX_POSTED) return { blockNumber: h(55), status: "0x1", from: "0xaa", to: "0xbb" };
      if (tx === TX_FRESH) return { blockNumber: h(180), status: "0x1", from: "0xaa", to: "0xbb" };
      return null;
    }
    if (method === "eth_getBlockByNumber") {
      const n = params[0] === "latest" ? HEAD : Number(params[0]);
      return { number: h(n), hash: bhash(n), timestamp: h(1_700_000_000 + n), l1BlockNumber: h(1000 + Math.floor(n / 20)), transactions: ["0x0", "0x1"] };
    }
    if (method === "eth_call") {
      if (opts.failNodeInterface) throw new Error("RPC refused the request");
      const { data } = params[0] as { data: string };
      if (data.startsWith("0xe5ca238c")) {
        const blk = Number.parseInt(data.slice(-8), 16);
        return blk <= POSTED_UP_TO ? word(ETH_HEAD - (1000 + batchOfBlock(blk)) + 1) : word(0);
      }
      if (data.startsWith("0x81f1adaf")) {
        const n = Number.parseInt(data.slice(10), 16);
        if (n > POSTED_UP_TO) throw new Error("RPC refused the request");
        return word(batchOfBlock(n));
      }
    }
    throw new Error(`unexpected ${method}`);
  };
  const eth = async (method: string, params: unknown[]) => {
    calls.push(`eth:${method}`);
    if (method === "eth_blockNumber") return h(ETH_HEAD);
    if (method === "eth_getBlockByNumber") {
      const tag = params[0];
      const n = tag === "finalized" ? FINAL : tag === "latest" ? ETH_HEAD : Number(tag);
      return { number: h(n), hash: bhash(n), timestamp: h(1_700_000_000 + n * 12) };
    }
    if (method === "eth_getLogs") {
      const f = params[0] as { fromBlock: string; toBlock: string; address: string; topics: (string | null)[] };
      assert.equal(f.address.toLowerCase(), SEQUENCER_INBOX);
      assert.equal(f.topics[0], BATCH_DELIVERED_TOPIC);
      const out = [];
      for (let b = Number(f.fromBlock); b <= Number(f.toBlock); b++) {
        const k = b - 1000;
        if (k < 1 || k * 10 > POSTED_UP_TO) continue;
        if (f.topics[1] && Number(f.topics[1]) !== k) continue;
        out.push({ address: SEQUENCER_INBOX, topics: [BATCH_DELIVERED_TOPIC, word(k)], data: "0x", blockNumber: h(b), transactionHash: `0x${k.toString(16).padStart(64, "f")}` });
      }
      return out;
    }
    throw new Error(`unexpected eth ${method}`);
  };
  return { rh, eth, calls };
}

test("a posted transaction gets its batch, the Ethereum transaction and the final flag", async () => {
  const t = await traceTx(model(), TX_POSTED);
  assert.equal(t.found, true);
  assert.equal(t.block?.number, 55);
  assert.equal(t.batch, 6);
  assert.equal(t.posted?.parentBlock, 1006);
  assert.equal(t.posted?.parentTxHash, `0x${(6).toString(16).padStart(64, "f")}`);
  assert.equal(t.final, true, "1006 <= finalized 1010");
  assert.ok(t.finalEstimate !== null);
});

test("a block with 0 confirmations is not posted, and the batch lookup that would fail is never made", async () => {
  const io = model();
  const t = await traceTx(io, TX_FRESH);
  assert.equal(t.found, true);
  assert.equal(t.batch, null);
  assert.equal(t.posted, null);
  assert.equal(t.final, false);
  assert.equal(t.confirmations, 0);
});

test("a failed node read is an error, never 'not posted'", async () => {
  await assert.rejects(() => traceTx(model({ failNodeInterface: true }), TX_POSTED));
});

test("an unknown hash is not found; a malformed one is refused without any read", async () => {
  assert.equal((await traceTx(model(), `0x${"3".repeat(64)}`)).found, false);
  const io = model();
  const bad = await traceTx(io, "0x1234");
  assert.equal(bad.found, false);
  assert.equal(io.calls.length, 0);
});

test("the newest posted block is found by search", async () => {
  const r = await lastPostedBlock(model(), HEAD, 120);
  assert.equal(r?.block, POSTED_UP_TO);
  assert.equal(r?.batch, batchOfBlock(POSTED_UP_TO));
});

test("the last block of a batch is found by search", async () => {
  assert.equal(await batchUpTo(model(), 7, 61, 150), 70);
});

test("epoch-rule estimate: start of epoch e + 3", () => {
  const epochLen = 32 * 12;
  const t = ETH_GENESIS + 10 * epochLen + 5;
  assert.equal(epochFinalityEstimate(t), ETH_GENESIS + 13 * epochLen);
});

test("durations read in plain units", () => {
  assert.equal(duration(null), "—");
  assert.equal(duration(42), "42s");
  assert.equal(duration(125), "2m 05s");
  assert.equal(duration(3 * 3600 + 60), "3h 01m");
});
