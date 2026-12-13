import { allowPublic, tooMany } from "@/lib/guard";
import { HASH, traceTx } from "@/lib/settle";
import { countCheck } from "@/lib/server/checks";
import { serverIo } from "@/lib/server/io";
import { bad, fail, ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* GET /api/trace?tx=0x…: the three stages of a Robinhood Chain transaction, read live from Robinhood Chain and Ethereum. */
export async function GET(request: Request) {
  const tx = new URL(request.url).searchParams.get("tx") ?? "";
  if (!HASH.test(tx)) return bad("tx must be 0x followed by 64 hex characters.");
  if (!(await allowPublic(getStore(), request, "trace", 20, 600))) return tooMany();
  try {
    const t = await traceTx(serverIo, tx.toLowerCase());
    if (t.found) await countCheck();
    return ok({ ...t, note: "A final result says Ethereum finalized the block holding the batch. It is not a guarantee about the transaction's content, and withdrawals to Ethereum have their own challenge window." }, 5);
  } catch (e) {
    return fail(e);
  }
}
