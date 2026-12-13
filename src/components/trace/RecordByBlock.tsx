"use client";

import { useState } from "react";
import { RecordPanel } from "@/components/trace/RecordPanel";

/* Record any Robinhood Chain block by number (the /tx page does the same for the block of one transaction). */
export function RecordByBlock() {
  const [v, setV] = useState("");
  const [block, setBlock] = useState<number | null>(null);
  const [nonce, setNonce] = useState(0);
  return (
    <div className="grid gap-4" data-testid="record-by-block">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(v.replace(/[,\s]/g, ""));
          setBlock(Number.isSafeInteger(n) && n > 0 ? n : null);
          setNonce((x) => x + 1);
        }}
      >
        <label className="grid gap-1">
          <span className="qs-label">Robinhood Chain block number</span>
          <input value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" className="w-[260px] max-w-full rounded-lg border border-[var(--color-line2)] px-3 py-2 font-mono text-[14px]" data-testid="record-block-input" />
        </label>
        <button type="submit" className="sx-btn-ink" data-testid="record-block-go">
          Read its stage
        </button>
      </form>
      {block ? <RecordPanel key={`${block}-${nonce}`} block={block} /> : null}
    </div>
  );
}
