import { allowPublic, tooMany } from "@/lib/guard";
import { getBoard } from "@/lib/server/board";
import { fail, ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

/* GET /api/board: posting lag now, recent batches with their Robinhood Chain ranges and waits, medians from those rows. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "board", 30, 600))) return tooMany();
  try {
    return ok(await getBoard(), 15);
  } catch (e) {
    return fail(e);
  }
}
