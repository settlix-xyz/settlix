import { BRAND, isAddress } from "@/config/brand";
import { BATCH_DELIVERED_TOPIC, NODE_INTERFACE, RH_BATCH_FACTS, SEQUENCER_INBOX } from "@/config/chainfacts";
import { CONTRACTS } from "@/config/contracts";

/*
 * Rules for the JSON-RPC relay, kept apart from the route so they can be tested. Every request is priced in units; each network
 * has a budget and the whole site has a ceiling. Only the request shapes the site itself issues pass.
 *
 * Robinhood Chain (/api/rpc):
 *   - eth_call to the NodeInterface (0xc8) with exactly findBatchContainingBlock(uint64) or getL1Confirmations(bytes32);
 *   - eth_call / eth_estimateGas to SettlixBeacon (once deployed) and eth_call to $STLX (once it exists);
 *   - receipts, transactions, blocks (without full transactions), balance, fees, chain id;
 *   - nothing is ever sent: transactions go from the visitor's own wallet. No state overrides, no eth_getLogs.
 * Ethereum (/api/rpc?chain=eth), the fallback for browsers that cannot reach the public Ethereum endpoints:
 *   - eth_getLogs of the SequencerInbox's SequencerBatchDelivered event only, over at most 1,000 blocks;
 *   - eth_blockNumber and eth_getBlockByNumber (without full transactions).
 */

export const MAX_CALLS = 20;
export const MAX_GAS = 3_000_000;
export const MAX_BODY = 40_000;
export const BUDGET = { units: 2_000, windowSec: 600, siteUnits: 40_000 };
export const MAX_CALL_DATA = 8_000;

const GAS_CAP_HEX = `0x${MAX_GAS.toString(16)}`;
const CALL_KEYS = new Set(["from", "to", "gas", "gasPrice", "maxFeePerGas", "maxPriorityFeePerGas", "value", "data", "input", "nonce", "type", "chainId"]);
const BLOCK_TAG = /^(latest|pending|safe|finalized|0x[0-9a-fA-F]{1,16})$/;
const HASH = /^0x[0-9a-fA-F]{64}$/;

/** NodeInterface reads the site makes: selector => exact call data length in hex characters. */
export const NODE_READS: Record<string, number> = {
  "0x81f1adaf": 2 + 8 + 64, // findBatchContainingBlock(uint64)
  "0xe5ca238c": 2 + 8 + 64, // getL1Confirmations(bytes32)
};

function shapeTx(tx: Record<string, unknown>, allowValue = false): string | null {
  // The node decodes field names case-insensitively ("TO" would override "to"), so only these exact names pass.
  for (const k of Object.keys(tx)) if (!CALL_KEYS.has(k)) return `Unsupported call field: ${k.slice(0, 32)}`;
  if (tx.input !== undefined) {
    if (tx.data !== undefined && tx.data !== tx.input) return "data and input disagree.";
    tx.data = tx.input;
    delete tx.input;
  }
  if (tx.data !== undefined && (typeof tx.data !== "string" || !/^0x[0-9a-fA-F]*$/.test(tx.data))) return "Call data must be hex.";
  if (tx.value !== undefined) {
    if (typeof tx.value !== "string" || !/^0x[0-9a-fA-F]{1,64}$/.test(tx.value)) return "Value must be hex.";
    if (!allowValue && !/^0x0*$/.test(tx.value)) return "Calls with value are not relayed.";
  }
  if (tx.gas === undefined) tx.gas = GAS_CAP_HEX;
  return null;
}

export const COST: Record<string, number> = {
  eth_call: 2,
  eth_getTransactionReceipt: 1,
  eth_getTransactionByHash: 1,
  eth_blockNumber: 1,
  eth_getBalance: 1,
  eth_chainId: 1,
  eth_gasPrice: 1,
  eth_getBlockByNumber: 1,
  eth_getTransactionCount: 1,
  eth_maxPriorityFeePerGas: 1,
  eth_estimateGas: 3,
};

export const ETH_COST: Record<string, number> = {
  eth_blockNumber: 1,
  eth_getBlockByNumber: 1,
  eth_getLogs: 4,
};

/** Contracts the browser reads by address (besides the NodeInterface). */
export function readTargets() {
  const list: string[] = [];
  if (isAddress(BRAND.ca)) list.push(BRAND.ca);
  if (isAddress(CONTRACTS.beacon)) list.push(CONTRACTS.beacon);
  return new Set(list.map((a) => a.toLowerCase()));
}

export type Call = { jsonrpc?: string; id?: unknown; method: string; params?: unknown[] };

const gasOf = (g: unknown) => (typeof g === "string" && /^0x[0-9a-fA-F]{1,16}$/.test(g) ? Number(BigInt(g)) : Infinity);
const blockNum = (v: unknown) => (typeof v === "string" && /^0x[0-9a-fA-F]{1,16}$/.test(v) ? Number(BigInt(v)) : NaN);

/** Checks a Robinhood Chain batch and returns its cost in units, or the reason it is refused. */
export function checkBatch(calls: Call[], targets = readTargets()): { units: number } | { error: string } {
  if (calls.length === 0 || calls.length > MAX_CALLS) return { error: `Between 1 and ${MAX_CALLS} calls per request.` };
  let units = 0;
  for (const c of calls) {
    if (!c || typeof c.method !== "string" || !Object.hasOwn(COST, c.method)) return { error: `Method not allowed: ${String(c?.method)}` };
    if (c.params !== undefined && !Array.isArray(c.params)) return { error: "params must be an array." };
    const params = c.params ?? [];
    units += COST[c.method];
    if (c.method === "eth_call" || c.method === "eth_estimateGas") {
      if (params.length > 2) return { error: "State overrides are not relayed." };
      const tx = params[0] as Record<string, unknown> | undefined;
      if (!tx || typeof tx !== "object" || typeof tx.to !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(tx.to)) return { error: `${c.method} needs a target address.` };
      const to = tx.to.toLowerCase();
      const shaped = shapeTx(tx, c.method === "eth_estimateGas");
      if (shaped) return { error: shaped };
      const data = typeof tx.data === "string" ? tx.data.toLowerCase() : "0x";
      if (to === NODE_INTERFACE) {
        if (c.method !== "eth_call") return { error: "Only reads go to the NodeInterface." };
        const len = NODE_READS[data.slice(0, 10)];
        if (len === undefined || data.length !== len) return { error: "Only the two batch reads go to the NodeInterface." };
      } else if (!targets.has(to)) {
        if (!(c.method === "eth_estimateGas" && (data === "0x" || data === ""))) return { error: `${c.method} target not served by this relay.` };
      }
      if (params[1] !== undefined && !(typeof params[1] === "string" && BLOCK_TAG.test(params[1]))) return { error: "Unsupported block tag." };
      if (gasOf(tx.gas) > MAX_GAS) return { error: "Gas above the relay cap." };
      if (data.length > MAX_CALL_DATA) return { error: "Call data too large." };
    }
    if (c.method === "eth_getBlockByNumber") {
      if (params[1] !== false) return { error: "eth_getBlockByNumber is relayed only with full transactions off (false)." };
      if (!(typeof params[0] === "string" && BLOCK_TAG.test(params[0]))) return { error: "Unsupported block tag." };
    }
    if ((c.method === "eth_getTransactionReceipt" || c.method === "eth_getTransactionByHash") && !(typeof params[0] === "string" && HASH.test(params[0]))) return { error: "A transaction hash is needed." };
  }
  return { units };
}

/** Checks an Ethereum batch (the site's fallback path for the parent chain). */
export function checkEthBatch(calls: Call[]): { units: number } | { error: string } {
  if (calls.length === 0 || calls.length > MAX_CALLS) return { error: `Between 1 and ${MAX_CALLS} calls per request.` };
  let units = 0;
  for (const c of calls) {
    if (!c || typeof c.method !== "string" || !Object.hasOwn(ETH_COST, c.method)) return { error: `Method not allowed: ${String(c?.method)}` };
    if (c.params !== undefined && !Array.isArray(c.params)) return { error: "params must be an array." };
    const params = c.params ?? [];
    units += ETH_COST[c.method];
    if (c.method === "eth_getBlockByNumber") {
      if (params[1] !== false) return { error: "Full transactions are not relayed." };
      if (!(typeof params[0] === "string" && BLOCK_TAG.test(params[0]))) return { error: "Unsupported block tag." };
    }
    if (c.method === "eth_getLogs") {
      if (params.length !== 1) return { error: "eth_getLogs takes one filter." };
      const f = params[0] as Record<string, unknown> | undefined;
      if (!f || typeof f !== "object") return { error: "Filter needed." };
      for (const k of Object.keys(f)) if (!["address", "fromBlock", "toBlock", "topics"].includes(k)) return { error: `Unsupported filter field: ${k.slice(0, 32)}` };
      if (typeof f.address !== "string" || f.address.toLowerCase() !== SEQUENCER_INBOX) return { error: "Only the SequencerInbox's logs are relayed." };
      const topics = f.topics as unknown[];
      if (!Array.isArray(topics) || topics.length < 1 || topics.length > 2 || String(topics[0]).toLowerCase() !== BATCH_DELIVERED_TOPIC) return { error: "Only SequencerBatchDelivered is relayed." };
      if (topics.length === 2 && !(typeof topics[1] === "string" && HASH.test(topics[1]))) return { error: "Bad batch topic." };
      const from = blockNum(f.fromBlock);
      const to = blockNum(f.toBlock);
      if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from + 1 > RH_BATCH_FACTS.logWindow) return { error: `A block range of at most ${RH_BATCH_FACTS.logWindow} blocks, as numbers.` };
    }
  }
  return { units };
}

export type RpcAnswer = { result: unknown } | { error: { code: number; message: string; data?: string } } | { down: true };

export type RelayDeps = {
  /** Charges the caller's budgets; returns the refusal message, or null when allowed. */
  charge: (units: number) => Promise<string | null>;
  one: (method: string, params: unknown[]) => Promise<RpcAnswer>;
  many: (calls: { method: string; params: unknown[] }[]) => Promise<(unknown | null)[]>;
};

/**
 * The relay's whole decision, without I/O of its own: shape and price first, then the budget, and only then the upstream RPC.
 * A refused request never reaches the RPC.
 */
export async function runRelay(body: Call | Call[], deps: RelayDeps, chain: "rh" | "eth" = "rh"): Promise<{ status: number; body: unknown }> {
  const calls = Array.isArray(body) ? body : [body];
  const checked = chain === "eth" ? checkEthBatch(calls) : checkBatch(calls);
  if ("error" in checked) return { status: 400, body: { error: checked.error } };
  const refused = await deps.charge(checked.units);
  if (refused) return { status: 429, body: { error: refused } };
  if (calls.length === 1 && !Array.isArray(body)) {
    const c = calls[0];
    const a = await deps.one(c.method, c.params ?? []);
    if ("down" in a) return { status: 502, body: { error: "The chain could not be reached." } };
    return { status: 200, body: { jsonrpc: "2.0", id: c.id ?? null, ...a } };
  }
  try {
    const results = await deps.many(calls.map((c) => ({ method: c.method, params: c.params ?? [] })));
    const out = calls.map((c, i) => (results[i] === null ? { jsonrpc: "2.0", id: c.id ?? null, error: { code: -32000, message: "RPC refused the request" } } : { jsonrpc: "2.0", id: c.id ?? null, result: results[i] }));
    return { status: 200, body: Array.isArray(body) ? out : out[0] };
  } catch {
    return { status: 502, body: { error: "The chain could not be reached." } };
  }
}
