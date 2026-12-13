/*
 * Read endpoints per chain. Robinhood Chain: the configured RPC (ROBINHOOD_RPC_URL / NEXT_PUBLIC_ROBINHOOD_RPC_URL) first, then
 * the public ones. Ethereum (the parent chain, read for batch transactions and the finalized block): ETHEREUM_RPC_URL first,
 * then public endpoints that accept eth_getLogs with an address filter. A local anvil URL is used alone, never mixed with
 * mainnet answers.
 */
export type ChainKey = "rh" | "eth";

const RH_PUBLIC = ["https://rpc.mainnet.chain.robinhood.com", "https://robinhood-rpc.publicnode.com", "https://robinhood.drpc.org"];
export const ETH_PUBLIC = ["https://ethereum-rpc.publicnode.com", "https://rpc.flashbots.net", "https://rpc.mevblocker.io", "https://mainnet.gateway.tenderly.co", "https://eth.drpc.org"];

const isLocal = (url: string) => /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/.test(url);
const uniq = (list: (string | undefined)[]) => list.filter((u): u is string => Boolean(u)).filter((u, i, all) => all.indexOf(u) === i);

export function endpointsFor(chain: ChainKey): string[] {
  if (chain === "rh") {
    const own = process.env.ROBINHOOD_RPC_URL || process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL;
    if (own && isLocal(own)) return [own];
    return uniq([own, ...RH_PUBLIC]);
  }
  const own = process.env.ETHEREUM_RPC_URL;
  if (own && isLocal(own)) return [own];
  return uniq([own, ...ETH_PUBLIC]);
}
