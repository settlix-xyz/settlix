"use client";

import { useState } from "react";
import { browserIo } from "@/lib/browserIo";
import { traceTx } from "@/lib/settle";
import { TraceCards } from "@/components/trace/TraceCards";
import { useTxTrace } from "@/components/trace/TxState";

/* Reads the same transaction again from this browser (Robinhood Chain via the relay or public RPC, Ethereum via public RPC). */
export function Recheck({ tx }: { tx: string }) {
  const { trace: t, setTrace } = useTxTrace();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="sx-btn-ink"
          disabled={busy}
          data-testid="recheck"
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              setTrace(await traceTx(browserIo, tx));
            } catch {
              setErr("A chain read failed in this browser. Try again in a moment.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Reading both chains…" : "Read again in this browser"}
        </button>
        {t ? <span className="sx-note">Read {new Date(t.readAt).toISOString().slice(11, 19)} UTC</span> : null}
      </div>
      {err ? <p className="sx-err mb-4">{err}</p> : null}
      <TraceCards trace={t} />
    </div>
  );
}
