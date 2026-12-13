import { allowPublic, tooMany } from "@/lib/guard";
import { beaconState } from "@/lib/server/beacon";
import { ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/* GET /api/beacon: SettlixBeacon state and each recent checkpoint compared with Ethereum and Robinhood Chain. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "beacon", 30, 600))) return tooMany();
  return ok(await beaconState(), 15);
}
