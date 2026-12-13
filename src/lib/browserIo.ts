"use client";

import { rpcCall } from "@/lib/client";
import type { Io } from "@/lib/settle";

/*
 * Browser callers for the shared settlement code. Robinhood Chain: the site relay first, then the public RPC (lib/client.ts).
 * Ethereum: public endpoints that allow browser requests, then the site relay (/api/rpc?chain=eth) as the fallback.
 */
const ETH = ["https://ethereum-rpc.publicnode.com", "https://mainnet.gateway.tenderly.co", "https://rpc.mevblocker.io", "https://rpc.flashbots.net", "/api/rpc?chain=eth"];
let pref = 0;

export class BrowserRpcError extends Error {
  constructor(message: string, readonly code: number | null) {
    super(message);
  }
}

async function eth(method: string, params: unknown[]): Promise<unknown> {
  let last: unknown = null;
  for (let n = 0; n < ETH.length; n++) {
    const i = (pref + n) % ETH.length;
    try {
      const res = await fetch(ETH[i], { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { result?: unknown; error?: { code?: number } | string } | null;
      if (!body || body.error || !("result" in body)) throw new BrowserRpcError("Ethereum endpoint refused the request", typeof body?.error === "object" ? (body.error.code ?? null) : null);
      pref = i;
      return body.result;
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error("Ethereum could not be reached.");
}

export const browserIo: Io = {
  rh: (method, params) => rpcCall(method, params),
  eth,
};
