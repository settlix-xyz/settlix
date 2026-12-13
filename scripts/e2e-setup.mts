// Local end-to-end only. Needs anvil forking Robinhood Chain on 127.0.0.1:7281 (chain id 4663).
//  1. deploys SettlixBeacon (scripts/deploy-anvil.mjs);
//  2. plans a checkpoint from REAL mainnet data with the publisher's own code (a batch about 30 minutes old), and writes it with
//     sync([...], 0, 0) from the publisher (anvil dev account 0) — finality is NOT written yet, so the block reads Posted;
//  3. prints JSON for e2e-browser.mjs, including the finalize() calldata the browser run sends later (real finalized block).
//   npx tsx scripts/e2e-setup.mts > e2e.json
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, encodeFunctionData, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ABI, plan, syncCalldata } from "../publisher/plan.mts";

const url = "http://127.0.0.1:7281";
const KEY0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const chain = { id: 4663, name: "anvil-4663", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const pub = createPublicClient({ chain, transport: http(url) });
const wallet = createWalletClient({ chain, transport: http(url), account: privateKeyToAccount(KEY0) });
if ((await pub.getChainId()) !== 4663) throw new Error("expected chain id 4663");

const d = JSON.parse(execFileSync("node", [fileURLToPath(new URL("./deploy-anvil.mjs", import.meta.url)), url], { encoding: "utf8" }).trim().split("\n").pop()!);
const p = await plan({ count: 0, batch: 0, rhBlockUpTo: 0, parentBlock: 0, finalized: 0 }, 15_000);
if (!p.items.length || !p.finalBlock) throw new Error(`nothing planned: ${p.notes.join("; ")}`);
const cp = p.items[0];
const syncTx = await wallet.sendTransaction({ to: d.beacon, data: syncCalldata({ ...p, finalBlock: 0, finalHash: `0x${"0".repeat(64)}` as Hex }) });
const sr = await pub.waitForTransactionReceipt({ hash: syncTx });
if (sr.status !== "success") throw new Error("sync failed");
const finalizeData = encodeFunctionData({ abi: ABI, functionName: "finalize", args: [BigInt(p.finalBlock), p.finalHash] } as never);
console.log(
  JSON.stringify({
    ...d,
    checkpoint: cp,
    syncTx,
    syncGas: Number(sr.gasUsed),
    finalBlock: p.finalBlock,
    finalIsAfterCheckpoint: p.finalBlock >= cp.parentBlock,
    finalizeData,
    recordBlock: cp.rhBlockUpTo - 5,
    wallet: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
  }),
);
