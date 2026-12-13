#!/usr/bin/env node
// Local chain only: on an anvil node forking Robinhood Chain (anvil --chain-id 4663 --fork-url …), installs a stand-in for the
// ArbSys precompile at 0x64 (anvil has no Nitro precompiles; the stand-in answers arbBlockNumber() = block.number), then deploys
// SettlixBeacon with publisher = anvil's public dev account 0 and the mainnet inbox/rollup. Prints JSON (address, tx, block, gas).
// Refuses any RPC that is not on localhost.
//   node scripts/deploy-anvil.mjs http://127.0.0.1:7281
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";

const url = process.argv[2] ?? "http://127.0.0.1:7281";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("local RPC only");
const KEY0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // printed by anvil itself
const chain = { id: 4663, name: "anvil-4663", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const account = privateKeyToAccount(KEY0);
const pub = createPublicClient({ chain, transport: http(url) });
const wallet = createWalletClient({ chain, transport: http(url), account });
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)));
const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/beacon-abi.json", import.meta.url)));
const mock = JSON.parse(readFileSync(new URL("./lib/mock-arbsys.json", import.meta.url)));
const INBOX = "0xbd0d173eeb87d57a09521c24388a12789f33ba96";
const ROLLUP = "0x23a19d23e89166adedbdcb432518ab01e4272d94";

await pub.request({ method: "anvil_setCode", params: ["0x0000000000000000000000000000000000000064", mock.runtime] });
const args = [account.address, INBOX, ROLLUP, 1n];
const hash = await wallet.deployContract({ abi, bytecode: art.SettlixBeacon, args });
const r = await pub.waitForTransactionReceipt({ hash });
if (r.status !== "success") throw new Error("deploy failed");
console.log(JSON.stringify({ beacon: r.contractAddress.toLowerCase(), deployTx: hash, deployBlock: Number(r.blockNumber), deployGas: Number(r.gasUsed), publisher: account.address }));
