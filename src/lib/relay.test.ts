import { test } from "node:test";
import assert from "node:assert/strict";
import { BATCH_DELIVERED_TOPIC, NODE_INTERFACE, SEQUENCER_INBOX } from "@/config/chainfacts";
import { checkBatch, checkEthBatch, runRelay } from "./relay";
import { upstreamError } from "./feeds/rpc-errors";

const BEACON = "0x5fc5360d0400a0fd4f2af552add042d716f1d168";
const KNOWN = new Set([BEACON]);
const call = (to: string, data = "0x", extra: Record<string, unknown> = {}) => ({ method: "eth_call", params: [{ to, data, ...extra }, "latest"] });
const word = (n: number) => n.toString(16).padStart(64, "0");

test("the two NodeInterface reads pass, nothing else does", () => {
  assert.ok("units" in checkBatch([call(NODE_INTERFACE, "0x81f1adaf" + word(5))]));
  assert.ok("units" in checkBatch([call(NODE_INTERFACE, "0xe5ca238c" + "ab".repeat(32))]));
  assert.ok("error" in checkBatch([call(NODE_INTERFACE, "0x81f1adaf" + word(5) + "00")]));
  assert.ok("error" in checkBatch([call(NODE_INTERFACE, "0x48e7f811" + word(5))]));
  assert.ok("error" in checkBatch([{ method: "eth_estimateGas", params: [{ to: NODE_INTERFACE, data: "0x81f1adaf" + word(5) }] }]));
});

test("unknown targets, overrides, logs and signed transactions are refused", () => {
  assert.ok("error" in checkBatch([call("0x000000000000000000000000000000000000dead", "0x18160ddd")]));
  assert.ok("error" in checkBatch([{ method: "eth_call", params: [{ to: BEACON, data: "0x" }, "latest", { [BEACON]: { code: "0x00" } }] }], KNOWN));
  assert.ok("error" in checkBatch([{ method: "eth_sendRawTransaction", params: ["0x02f8"] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getLogs", params: [{}] }]));
  assert.ok("error" in checkBatch([call(BEACON, "0x00", { TO: BEACON })], KNOWN));
  assert.ok("error" in checkBatch([call(BEACON, "0x00", { value: "0x1" })], KNOWN));
});

test("the beacon is read and estimated once known; gas is capped", () => {
  assert.ok("units" in checkBatch([call(BEACON, "0x12345678")], KNOWN));
  assert.ok("units" in checkBatch([{ method: "eth_estimateGas", params: [{ from: BEACON, to: BEACON, data: "0x12345678" }] }], KNOWN));
  assert.ok("error" in checkBatch([call(BEACON, "0x12", { gas: "0xffffffff" })], KNOWN));
});

test("receipts need a hash and blocks are relayed without full transactions", () => {
  assert.ok("units" in checkBatch([{ method: "eth_getTransactionReceipt", params: ["0x" + "1".repeat(64)] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getTransactionReceipt", params: ["0x12"] }]));
  assert.ok("units" in checkBatch([{ method: "eth_getBlockByNumber", params: ["latest", false] }]));
  assert.ok("error" in checkBatch([{ method: "eth_getBlockByNumber", params: ["latest", true] }]));
});

test("Ethereum: only the SequencerInbox batch event, at most 1,000 blocks", () => {
  const f = (extra: Record<string, unknown> = {}) => ({ method: "eth_getLogs", params: [{ address: SEQUENCER_INBOX, fromBlock: "0x10", toBlock: "0x3f7", topics: [BATCH_DELIVERED_TOPIC], ...extra }] });
  assert.ok("units" in checkEthBatch([f()]));
  assert.ok("units" in checkEthBatch([f({ topics: [BATCH_DELIVERED_TOPIC, "0x" + word(445_932)] })]));
  assert.ok("error" in checkEthBatch([f({ toBlock: "0x3f8" })]));
  assert.ok("error" in checkEthBatch([f({ address: "0x000000000000000000000000000000000000dead" })]));
  assert.ok("error" in checkEthBatch([f({ topics: ["0x" + "0".repeat(64)] })]));
  assert.ok("error" in checkEthBatch([f({ toBlock: "latest" })]));
  assert.ok("error" in checkEthBatch([f({ blockHash: "0x" + "1".repeat(64) })]));
  assert.ok("error" in checkEthBatch([{ method: "eth_call", params: [{ to: SEQUENCER_INBOX, data: "0x" }, "latest"] }]));
});

test("a refused request never reaches the RPC and is not charged", async () => {
  let reached = false;
  let charged = 0;
  const out = await runRelay({ method: "eth_sendRawTransaction", params: ["0x02"] }, { charge: async (u) => ((charged += u), null), one: async () => ((reached = true), { result: "0x" }), many: async () => [] });
  assert.equal(out.status, 400);
  assert.equal(reached, false);
  assert.equal(charged, 0);
});

test("an upstream error with a provider URL never reaches the response", async () => {
  const leaky = { code: -32000, message: "failed at https://x.alchemy.com/v2/SECRETKEY123456789012345" };
  class E extends Error {
    constructor(message: string, readonly revert = false, readonly data: string | null = null) {
      super(message);
    }
  }
  const out = await runRelay(call(NODE_INTERFACE, "0x81f1adaf" + word(5)), {
    charge: async () => null,
    one: async (method) => {
      const e = upstreamError(leaky, E, method);
      return e.revert ? { error: { code: 3, message: "execution reverted" } } : { error: { code: -32000, message: e.message } };
    },
    many: async () => [],
  });
  const text = JSON.stringify(out.body);
  assert.ok(!text.includes("alchemy") && !text.includes("SECRET"));
  assert.match(text, /RPC refused the request/);
});
