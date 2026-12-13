import { io } from "./lib/io-node.mjs";
import { traceTx, rhBlock, lastPostedBlock, fmtUtc, duration } from "../src/lib/settle.ts";
const head = await rhBlock(io as never, "latest");
console.log("head", head);
const lp = await lastPostedBlock(io as never, head!.number);
console.log("lastPosted", lp);
for (const back of [3000, 30000]) {
  const b = (await io.rh("eth_getBlockByNumber", ["0x" + (head!.number - back).toString(16), false])) as { transactions: string[] };
  let n = head!.number - back; let txs = b.transactions;
  while (txs.length < 2) { n--; txs = ((await io.rh("eth_getBlockByNumber", ["0x" + n.toString(16), false])) as { transactions: string[] }).transactions; }
  const t = await traceTx(io as never, txs[1]);
  console.log(JSON.stringify(t, null, 1));
  if (t.block && t.posted?.parentTime) console.log("seq", fmtUtc(t.block.timestamp), "posted", fmtUtc(t.posted.parentTime), duration(t.posted.parentTime - t.block.timestamp), "final est", fmtUtc(t.finalEstimate));
}
