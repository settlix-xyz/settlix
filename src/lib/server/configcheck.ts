import "server-only";
import { BRIDGE, CONFIRM_PERIOD_BLOCKS, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { rpcBatch } from "@/lib/feeds/rpc";

/*
 * Daily-style config check (the risk the plan names: the rollup's contracts change in an upgrade). Asks the rollup on Ethereum
 * for its inbox, bridge, chain id and challenge window, and compares each with the addresses this site reads. Cached 10 min.
 */
export type ConfigCheck = { readAt: number; items: { what: string; expected: string; answered: string | null; matches: boolean | null }[] };

const CALLS = [
  { what: "rollup.sequencerInbox()", sel: "0xee35f327", expected: SEQUENCER_INBOX, kind: "address" },
  { what: "rollup.bridge()", sel: "0xe78cea92", expected: BRIDGE, kind: "address" },
  { what: "rollup.chainId()", sel: "0x9a8a0592", expected: "4663", kind: "uint" },
  { what: "rollup.confirmPeriodBlocks()", sel: "0x2e7acfa6", expected: String(CONFIRM_PERIOD_BLOCKS), kind: "uint" },
] as const;

const g = globalThis as unknown as { __settlixConfig?: ConfigCheck };

export async function configCheck(): Promise<ConfigCheck> {
  if (g.__settlixConfig && Date.now() - g.__settlixConfig.readAt < 600_000) return g.__settlixConfig;
  let raw: (string | null)[] = CALLS.map(() => null);
  try {
    raw = await rpcBatch<string>(CALLS.map((c) => ({ method: "eth_call", params: [{ to: ROLLUP, data: c.sel }, "latest"] })), "eth");
  } catch {
    // every item reads as not answered
  }
  const items = CALLS.map((c, i) => {
    const r = raw[i];
    if (typeof r !== "string" || r.length < 66) return { what: c.what, expected: c.expected, answered: null, matches: null };
    const answered = c.kind === "address" ? `0x${r.slice(-40)}`.toLowerCase() : BigInt(r).toString();
    return { what: c.what, expected: c.expected, answered, matches: answered === c.expected.toLowerCase() };
  });
  const value = { readAt: Date.now(), items };
  if (items.some((i) => i.answered !== null)) g.__settlixConfig = value;
  return value;
}
