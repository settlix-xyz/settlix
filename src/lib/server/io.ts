import "server-only";
import { rpcBatch, rpcOn } from "@/lib/feeds/rpc";
import type { Io } from "@/lib/settle";

/** Server-side callers for the shared settlement code: Robinhood Chain and Ethereum through src/lib/feeds/rpc.ts. */
export const serverIo: Io = {
  rh: (method, params) => rpcOn("rh", method, params),
  eth: (method, params) => rpcOn("eth", method, params),
};

/** A Robinhood Chain JSON batch where every entry must answer; throws if any entry failed. */
export async function rhBatchStrict<T>(calls: { method: string; params: unknown[] }[]): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < calls.length; i += 20) {
    const part = await rpcBatch<T>(calls.slice(i, i + 20), "rh");
    if (part.some((x) => x === null)) throw new Error("A batched read failed");
    out.push(...(part as T[]));
  }
  return out;
}
