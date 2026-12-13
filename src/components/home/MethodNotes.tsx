import Link from "next/link";

/* Home S8: six outlined cards, each opening a section of /method (the reference's six outlined post cards). */
export const NOTES = [
  { id: "batch", tag: "Posted", title: "Which batch holds a block", body: "The Robinhood Chain node's NodeInterface answers findBatchContainingBlock; zero Ethereum confirmations means not posted yet." },
  { id: "inbox", tag: "Posted", title: "Finding the Ethereum transaction", body: "The SequencerBatchDelivered log on the SequencerInbox, matched by batch number, searched near where the node says it landed." },
  { id: "final", tag: "Final", title: "What final means here", body: "The Ethereum block that delivered the batch is at or below Ethereum's finalized block. The expected time is an epoch-rule estimate." },
  { id: "window", tag: "Limits", title: "The withdrawal window is separate", body: "Moving funds back to Ethereum waits the rollup's challenge window, about 6.4 days, whatever the batch status." },
  { id: "beacon", tag: "Contract", title: "What the beacon can check", body: "The contract cannot read Ethereum. Checkpoints are the publisher's statement, and the site compares each one with both chains." },
  { id: "lag", tag: "Board", title: "How the lag numbers are made", body: "Medians over the newest batches read at that moment, with every input linked. Not a long-term average." },
] as const;

export function MethodNotes() {
  return (
    <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
      {NOTES.map((n, i) => (
        <Link key={n.id} href={`/method#${n.id}`} className="sx-outline-card group block" data-reveal style={{ ["--i" as string]: i % 3 }}>
          <div className="grid h-[160px] place-items-center bg-[#f2f2f2] font-mono text-[64px] text-[#0b0b0b] transition-colors group-hover:bg-[#e6e6e6]">{String(i + 1).padStart(2, "0")}</div>
          <div className="p-4">
            <span className="sx-tag">{n.tag}</span>
            <h3 className="mt-6 text-[24px] leading-[1.15] tracking-[-0.02em]">{n.title}</h3>
            <p className="mt-3 text-[16px] leading-[1.35] text-[var(--color-muted)]">{n.body}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
