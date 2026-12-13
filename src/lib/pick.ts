/*
 * "Trace a real tx": picks a recent Robinhood Chain user transaction whose batch Ethereum has already finalized, then traces it.
 * Isomorphic (the home page runs it in the browser). Steps are reported through onStep so the page can show what it is reading.
 *   1. Ethereum's finalized block and its time.
 *   2. Robinhood Chain's head; its block rate from the head and a block 20,000 earlier.
 *   3. A Robinhood Chain block made about 5 minutes before that finalized time (so its batch landed before it).
 *   4. The first block from there with a user transaction (index 0 of every block is the chain's own system transaction).
 *   5. traceTx on that transaction. If it is not final yet, step 10 minutes further back (at most 3 tries).
 */
import { ethFinalized, rhBlock, traceTx, type Io, type Trace } from "@/lib/settle";

export async function pickFinalTx(io: Io, onStep: (s: string) => void = () => undefined): Promise<Trace> {
  onStep("Reading Ethereum's finalized block");
  const fin = await ethFinalized(io);
  if (!fin) throw new Error("Ethereum's finalized block could not be read.");
  onStep(`Ethereum finalized block ${fin.number.toLocaleString("en-US")}`);
  const head = await rhBlock(io, "latest");
  if (!head) throw new Error("Robinhood Chain's head could not be read.");
  const back = await rhBlock(io, Math.max(1, head.number - 20_000));
  const rate = back && head.timestamp > back.timestamp ? (head.number - back.number) / (head.timestamp - back.timestamp) : 8;
  onStep(`Robinhood Chain head ${head.number.toLocaleString("en-US")} (${rate.toFixed(1)} blocks per second)`);
  let target = fin.timestamp - 300;
  for (let attempt = 0; attempt < 3; attempt++) {
    let n = Math.max(1, Math.round(head.number - (head.timestamp - target) * rate));
    let txHash: string | null = null;
    for (let k = 0; k < 40 && !txHash; k++, n--) {
      const b = (await io.rh("eth_getBlockByNumber", [`0x${n.toString(16)}`, false])) as { transactions?: string[] } | null;
      if (b?.transactions && b.transactions.length > 1) txHash = b.transactions[1];
    }
    if (!txHash) throw new Error("No user transaction found near that block.");
    onStep(`Picked transaction ${txHash.slice(0, 10)}… in block ${(n + 1).toLocaleString("en-US")}`);
    const t = await traceTx(io, txHash);
    if (t.final) return t;
    onStep("Its batch is not final yet; stepping 10 minutes further back");
    target -= 600;
  }
  throw new Error("No final transaction found in three tries.");
}
