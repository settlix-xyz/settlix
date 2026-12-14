/*
 * SETTLIX publisher: writes the newest posted batch and Ethereum's finality to SettlixBeacon, about every 10 minutes
 * (src/config/publisher.ts; measured cost there and in the README).
 * Run by the owner, never by the site. Reads chain data with the same code the site uses (src/lib/settle.ts).
 *
 *   npm run publisher -- --dry-run --once     read mainnet, print what would be sent and the calldata, send nothing
 *   npm run publisher                         loop: one sync() per round when there is something new
 *
 * Environment (process environment; names and formats only, values belong to the owner):
 *   SETTLIX_BEACON              SettlixBeacon address (0x + 40 hex). Optional in --dry-run (then the beacon is taken as empty).
 *   SETTLIX_PUBLISHER_KEY_PATH  path to a file holding the publisher's private key (0x + 64 hex). Read only when sending.
 *   SETTLIX_RH_RPC              optional Robinhood Chain RPC URL (default: the official RPC through scripts/rhrpc.mjs)
 *   ETHEREUM_RPC_URL            optional Ethereum RPC URL (default: public endpoints)
 *   SETTLIX_INTERVAL_SEC        optional, whole seconds between rounds; default 600 (10 minutes), minimum 60
 */
import { readFileSync } from "node:fs";
import { createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { beaconLast, isAddr, plan, syncCalldata } from "./plan.mts";
import { intervalSec } from "../src/config/publisher.ts";

const DRY = process.argv.includes("--dry-run");
const ONCE = process.argv.includes("--once");
const BEACON = (process.env.SETTLIX_BEACON ?? "").toLowerCase();
const INTERVAL = intervalSec(process.env.SETTLIX_INTERVAL_SEC);

async function round() {
  const last = await beaconLast(BEACON);
  const p = await plan(last);
  const stamp = new Date().toISOString().slice(0, 19);
  console.log(`${stamp} beacon ${isAddr(BEACON) ? BEACON : "(none: taken as empty)"} last batch ${last.batch} finalized ${last.finalized}`);
  for (const n of p.notes) console.log(`  note: ${n}`);
  if (!p.items.length && !p.finalBlock) return console.log("  nothing to write");
  for (const i of p.items) console.log(`  checkpoint batch ${i.batch} upTo ${i.rhBlockUpTo} Ethereum block ${i.parentBlock} tx ${i.parentTxHash}`);
  if (p.finalBlock) console.log(`  finality Ethereum block ${p.finalBlock} ${p.finalHash}`);
  const data = syncCalldata(p);
  if (DRY) return console.log(`  dry run: sync calldata (${(data.length - 2) / 2} bytes)\n  ${data}`);
  if (!isAddr(BEACON)) throw new Error("SETTLIX_BEACON is not set");
  const path = process.env.SETTLIX_PUBLISHER_KEY_PATH;
  if (!path) throw new Error("SETTLIX_PUBLISHER_KEY_PATH is not set");
  const key = readFileSync(path, "utf8").trim() as Hex;
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error("the key file must hold 0x followed by 64 hex characters");
  const url = process.env.SETTLIX_RH_RPC ?? "https://rpc.mainnet.chain.robinhood.com";
  const chain = { id: 4663, name: "Robinhood Chain", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
  const wallet = createWalletClient({ chain, transport: http(url), account: privateKeyToAccount(key) });
  const hash = await wallet.sendTransaction({ to: BEACON as Hex, data });
  console.log(`  sent ${hash}`);
}

for (;;) {
  try {
    await round();
  } catch (e) {
    console.log(`  round failed: ${e instanceof Error ? e.message : "unknown"}`);
  }
  if (ONCE) break;
  console.log(`  next round in ${INTERVAL} s`);
  await new Promise((r) => setTimeout(r, INTERVAL * 1000));
}
