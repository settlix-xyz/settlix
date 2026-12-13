import { BRAND, CHAIN } from "@/config/brand";
import { BRIDGE, CONFIRM_PERIOD_BLOCKS, NODE_INTERFACE, PARENT, ROLLUP, SEQUENCER_INBOX } from "@/config/chainfacts";
import { CONTRACTS, DEPLOYED, EVIDENCE_TXS, PARAMS, POWERS, beaconLive } from "@/config/contracts";
import bytecode from "@/lib/contracts/bytecode.json";
import { allowPublic, tooMany } from "@/lib/guard";
import { LIMITS } from "@/lib/copy";
import { beaconState } from "@/lib/server/beacon";
import { getBoard } from "@/lib/server/board";
import { checkCounts } from "@/lib/server/checks";
import { publicError } from "@/lib/server/public-error";
import { ok } from "@/lib/server/respond";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

/* GET /api/proof: everything the site claims, with the address or number that backs it. Nothing here is typed in by hand. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 20, 400))) return tooMany();
  const [board, beacon, checks] = await Promise.all([getBoard().catch((e) => publicError("board", e)), beaconState(), checkCounts()]);
  return ok(
    {
      project: BRAND.name,
      what: BRAND.description,
      chain: { name: CHAIN.name, id: CHAIN.id, parent: PARENT },
      sources: {
        nodeInterface: { address: NODE_INTERFACE, reads: ["findBatchContainingBlock(uint64)", "getL1Confirmations(bytes32)"] },
        sequencerInbox: { address: SEQUENCER_INBOX, chain: "Ethereum", event: "SequencerBatchDelivered" },
        rollup: { address: ROLLUP, chain: "Ethereum", chainId: 4663, confirmPeriodBlocks: CONFIRM_PERIOD_BLOCKS },
        bridge: { address: BRIDGE, chain: "Ethereum" },
        finality: "Ethereum's finalized block (eth_getBlockByNumber \"finalized\")",
      },
      board: typeof board === "string" ? { error: board } : board,
      contract: {
        name: "SettlixBeacon",
        deployed: beaconLive(),
        address: CONTRACTS.beacon || null,
        deployTx: DEPLOYED.deployTx || null,
        creationCodeSha256: bytecode.creationSha256,
        params: PARAMS,
        powers: POWERS,
        state: beacon,
      },
      siteChecks: { ...checks, note: "Count of transaction checks made through this site. No hash, address or IP is stored." },
      evidenceTxs: EVIDENCE_TXS,
      limits: LIMITS,
    },
    15,
  );
}
