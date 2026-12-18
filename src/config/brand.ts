// Single place to change project identity. Everything on the site reads from here.
// To publish the real token contract address, replace the value of CA below. The header pill, the footer, the token page
// and every explorer link derive from it. Anything that is not a 0x + 40 hex address is treated as "not launched yet".

/** Contract address of $STLX on Robinhood Chain. "TBA" until the token exists: anything that is not 0x + 40 hex reads as not launched. */
const CA: string = "TBA";

/**
 * True once the domain serves this site. While false, pages carry noindex and a production *.vercel.app host is served as is
 * instead of redirecting to a domain that does not serve the site.
 * 14 Dec 2026: settlix.xyz answers NXDOMAIN and whois "not found" (not registered yet), so false. The lead flips it once the
 * host serves the site.
 */
export const DOMAIN_LIVE = true;

export const isAddress = (v: string): v is `0x${string}` => /^0x[0-9a-fA-F]{40}$/.test(v);

const NAME = "SETTLIX";
/** Short name for the nav and tight spaces. */
const SHORT = "SETTLIX";
const SLUG = "settlix";
/** Shown upper case everywhere. The only place the ticker is written. */
const TICKER = "STLX";
const DOMAIN = "settlix.xyz";
/** X account of the project. The order says "https://x.com/" (not created yet), so empty: hides X links, twitter:site and sameAs. */
const X_HANDLE: string = "settlix_xyz";

export const BRAND = {
  name: NAME,
  short: SHORT,
  slug: SLUG,
  ticker: TICKER,
  symbol: `$${TICKER}`,
  domain: DOMAIN,
  url: `https://${DOMAIN}`,
  /** Token name as the owner wrote it ("settlix"), shown with the brand spelling. */
  tokenName: "SETTLIX",
  slogan:
    "Your trade is in a Robinhood Chain block. Has that block been posted to the parent chain yet, and is it final? SETTLIX answers for any transaction.",
  tagline: "Paste a transaction hash. Three stages, three times, read from Robinhood Chain and Ethereum.",
  category: "Settlement status tracker",
  chainName: "Robinhood Chain",
  description: `${NAME} shows, for any Robinhood Chain transaction, when the sequencer accepted it, when its block was posted to Ethereum in a batch (with the Ethereum transaction), and whether that Ethereum block is final, read live from both chains. It reports status; it does not settle anything.`,
  x: X_HANDLE ? `https://x.com/${X_HANDLE}` : "",
  hasX: X_HANDLE.length > 0,
  xHandle: X_HANDLE ? `@${X_HANDLE}` : "",
  /** Public source repository (footer link, sameAs, llms.txt source line). An empty value hides all of them. */
  github: "https://github.com/settlix-xyz/settlix" as string,
  ca: CA,
} as const;

/** True once BRAND.github points at an actual repository (owner/name), not empty or the bare host. */
export const hasGithub = /^https:\/\/github\.com\/[^/]+\/[^/]+/.test(BRAND.github);

// Public endpoints are the default. An operator can point the site at a private RPC with ROBINHOOD_RPC_URL
// (server) / NEXT_PUBLIC_ROBINHOOD_RPC_URL (browser). Both are optional.
const PUBLIC_RPC = "https://rpc.mainnet.chain.robinhood.com";

export const CHAIN = {
  id: 4663,
  hex: "0x1237",
  name: "Robinhood Chain",
  nativeSymbol: "ETH",
  decimals: 18,
  publicRpc: PUBLIC_RPC,
  rpc: process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL || PUBLIC_RPC,
  /** Second public endpoint, used for reads only when the first one fails. */
  fallbackRpc: "https://robinhood-rpc.publicnode.com",
  /** Third read endpoint for server code (some networks intercept the official host). */
  spareRpc: "https://robinhood.drpc.org",
  explorer: "https://robinhoodchain.blockscout.com",
} as const;

/** wallet_addEthereumChain parameters, used when the wallet does not know the chain yet (error 4902). */
export function addChainParams() {
  return {
    chainId: CHAIN.hex,
    chainName: CHAIN.name,
    rpcUrls: [CHAIN.publicRpc],
    blockExplorerUrls: [CHAIN.explorer],
    nativeCurrency: { name: "Ether", symbol: CHAIN.nativeSymbol, decimals: CHAIN.decimals },
  };
}

/** RPC for server code: the private endpoint when set, else the public one. */
export function serverRpc() {
  return process.env.ROBINHOOD_RPC_URL || process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL || PUBLIC_RPC;
}

export const TOKEN = {
  get isLive() {
    return isAddress(BRAND.ca);
  },
  get explorerUrl() {
    return isAddress(BRAND.ca) ? explorerToken(BRAND.ca) : null;
  },
};

export function explorerAddress(address: string) {
  return `${CHAIN.explorer}/address/${address}`;
}
export function explorerToken(address: string) {
  return `${CHAIN.explorer}/token/${address}`;
}
export function explorerTx(hash: string) {
  return `${CHAIN.explorer}/tx/${hash}`;
}
export function shortAddress(address: string, head = 6, tail = 4) {
  if (address.length <= head + tail + 2) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/**
 * Chart links: DEXTools only. Robinhood Chain is listed there under the chain slug "robinhood".
 */
export const DEXTOOLS_CHAIN = "robinhood";
export function chartUrl(address: string): string | null {
  return isAddress(address) ? `https://www.dextools.io/app/en/${DEXTOOLS_CHAIN}/pair-explorer/${address.toLowerCase()}` : null;
}

/**
 * Where $STLX launches: TBA in public copy. Internal note: Pons on Robinhood Chain is the likely launchpad, as for the owner's
 * other launches. Before the CA is real, the buy button opens the launchpad home and says "At launch". SETTLIX never needs the
 * token: checking a transaction is free and recording a block's stage costs only gas.
 */
export const LAUNCHPAD = {
  name: "Pons",
  home: "https://ponsfamily.com/launchpad",
  tokenUrl: (address: string) => `https://ponsfamily.com/launchpad/${address.toLowerCase()}`,
} as const;

export function buyUrl(): string {
  return isAddress(BRAND.ca) ? LAUNCHPAD.tokenUrl(BRAND.ca) : LAUNCHPAD.home;
}
