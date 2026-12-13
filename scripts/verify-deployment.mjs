#!/usr/bin/env node
// Checks a SettlixBeacon deployment against this repository, using only the chain:
//   node scripts/verify-deployment.mjs --beacon 0x… --tx 0x… [--publisher 0x…]
// 1. chain id is 4663;
// 2. the creation transaction's input is this repository's compiled SettlixBeacon creation code (src/lib/contracts/bytecode.json,
//    sha256 printed) followed by constructor arguments, and its receipt created exactly --beacon;
// 3. the arguments are the mainnet inbox and rollup and parent chain id 1 (and --publisher when given), and the contract's own
//    getters answer the same;
// 4. the deployed runtime code equals what this creation code produces (eth_call of the same creation input at the latest block).
// RPC: VERIFY_RPC_URL if set (any URL), otherwise the official Robinhood Chain RPC resolved over DNS-over-HTTPS.
// Exit code 0 only when every check passes.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { decodeAbiParameters, decodeFunctionResult, encodeFunctionData } from "viem";
import { rpc as rhRpc } from "./rhrpc.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith("--") ? [...acc, [v.slice(2), all[i + 1]]] : acc), []));
const URL_ = process.env.VERIFY_RPC_URL;
const rpc = URL_
  ? async (method, params = []) => {
      const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((x) => x.json());
      if (r.error) throw new Error("RPC refused the request");
      return r.result;
    }
  : rhRpc;
const art = JSON.parse(readFileSync(new URL("../src/lib/contracts/bytecode.json", import.meta.url)));
const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/beacon-abi.json", import.meta.url)));
const WANT = { inbox: "0xbd0d173eeb87d57a09521c24388a12789f33ba96", rollup: "0x23a19d23e89166adedbdcb432518ab01e4272d94", parent: 1n };

const beacon = (args.beacon ?? "").toLowerCase();
const txh = (args.tx ?? "").toLowerCase();
if (!/^0x[0-9a-f]{40}$/.test(beacon) || !/^0x[0-9a-f]{64}$/.test(txh)) {
  console.error("usage: node scripts/verify-deployment.mjs --beacon 0x… --tx 0x… [--publisher 0x…]");
  process.exit(2);
}
let fails = 0;
const check = (name, cond, detail = "") => {
  if (!cond) fails++;
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
};
const read = async (fn) => decodeFunctionResult({ abi, functionName: fn, data: await rpc("eth_call", [{ to: beacon, data: encodeFunctionData({ abi, functionName: fn }) }, "latest"]) });

const creation = art.SettlixBeacon.toLowerCase();
console.log(`creation code sha256 ${createHash("sha256").update(Buffer.from(creation.slice(2), "hex")).digest("hex")} (expected ${art.creationSha256})`);
check("chain id is 4663", Number(BigInt(await rpc("eth_chainId", []))) === 4663);
const tx = await rpc("eth_getTransactionByHash", [txh]);
const rc = await rpc("eth_getTransactionReceipt", [txh]);
check("creation transaction found and succeeded", Boolean(tx && rc && rc.status === "0x1"));
check("it created exactly --beacon", rc?.contractAddress?.toLowerCase() === beacon, rc?.contractAddress ?? "none");
const input = (tx?.input ?? "").toLowerCase();
check("its input starts with this repository's creation code", input.startsWith(creation));
let decoded = null;
try {
  decoded = decodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "address" }, { type: "uint64" }], `0x${input.slice(creation.length)}`);
} catch {
  // reported below
}
check("constructor arguments decode", Boolean(decoded));
if (decoded) {
  const [pub, inbox, rollup, parent] = decoded;
  check("sequencerInbox argument is the mainnet inbox", inbox.toLowerCase() === WANT.inbox, inbox);
  check("rollup argument is the mainnet rollup", rollup.toLowerCase() === WANT.rollup, rollup);
  check("parentChainId argument is 1", parent === WANT.parent);
  if (args.publisher) check("publisher argument is --publisher", pub.toLowerCase() === args.publisher.toLowerCase(), pub);
  else console.log(`info publisher ${pub}`);
  check("publisher() answers the argument", (await read("publisher")).toLowerCase() === pub.toLowerCase());
  check("sequencerInbox() answers the argument", (await read("sequencerInbox")).toLowerCase() === WANT.inbox);
  check("rollup() answers the argument", (await read("rollup")).toLowerCase() === WANT.rollup);
  check("parentChainId() answers 1", (await read("parentChainId")) === 1n);
}
const code = (await rpc("eth_getCode", [beacon, "latest"])).toLowerCase();
const expected = (await rpc("eth_call", [{ data: input }, "latest"])).toLowerCase();
check("deployed runtime equals what this creation input produces", code.length > 2 && code === expected, `${(code.length - 2) / 2} bytes`);
console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
