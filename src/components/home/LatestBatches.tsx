import { boardOrNull } from "@/lib/server/board-safe";
import { BatchTable } from "@/components/board/BatchTable";
import { fmtUtc } from "@/lib/settle";

/* Home S7: the newest six batches, read live (cached 30 s on the server). */
export async function LatestBatches() {
  const board = await boardOrNull();
  if (!board) return <p className="sx-note">The newest batches could not be read just now. Try the board in a minute.</p>;
  return (
    <div data-reveal>
      <BatchTable rows={board.batches.slice(0, 6)} compact />
      <p className="sx-note mt-3">Read {fmtUtc(Math.floor(board.readAt / 1000))} from Ethereum logs and the Robinhood Chain node.</p>
    </div>
  );
}
