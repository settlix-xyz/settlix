// JSON-RPC callers for Node scripts: Robinhood Chain through the DoH-resolved official host (scripts/rhrpc.mjs), Ethereum
// through the public endpoints in order. Reads only.
import { rpc as rhRpc } from "../rhrpc.mjs";

const ETH = (process.env.ETHEREUM_RPC_URL ? [process.env.ETHEREUM_RPC_URL] : []).concat([
  "https://mainnet.gateway.tenderly.co",
  "https://rpc.mevblocker.io",
  "https://ethereum-rpc.publicnode.com",
  "https://rpc.flashbots.net",
]);

export class CallError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
    this.revert = code === 3;
  }
}

export async function rh(method, params) {
  if (process.env.SETTLIX_RH_RPC) return post(process.env.SETTLIX_RH_RPC, method, params);
  // All builders on this machine share one IP: back off on a rate limit (429) instead of failing.
  for (let k = 0; ; k++) {
    try {
      return await rhRpc(method, params);
    } catch (e) {
      const m = /"code":(-?\d+)/.exec(String(e.message));
      const code = m ? Number(m[1]) : 0;
      if ((code === 429 || /rate|too many/i.test(String(e.message))) && k < 6) {
        await new Promise((r) => setTimeout(r, 1500 * (k + 1)));
        continue;
      }
      throw new CallError("RPC refused the request", code);
    }
  }
}

async function post(url, method, params) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new CallError("RPC refused the request", j.error.code);
  return j.result;
}

let pref = 0;
export async function eth(method, params) {
  let last;
  for (let n = 0; n < ETH.length; n++) {
    const i = (pref + n) % ETH.length;
    try {
      const out = await post(ETH[i], method, params);
      pref = i;
      return out;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export const io = { rh, eth };
