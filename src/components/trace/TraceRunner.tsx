"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserIo } from "@/lib/browserIo";
import { pickFinalTx } from "@/lib/pick";
import type { Trace } from "@/lib/settle";
import { TraceCards } from "@/components/trace/TraceCards";

export const TRACE_EVENT = "sx:trace-real";

/*
 * Home section 2: the stage cards plus the one-click check. "Trace a real tx" (here or in the hero) picks a recent final
 * Robinhood Chain transaction and traces it IN THIS BROWSER against Robinhood Chain and Ethereum public endpoints (site relay as
 * fallback). No wallet, nothing sent.
 */
export function TraceRunner() {
  const [steps, setSteps] = useState<string[]>([]);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const run = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setTrace(null);
    setSteps([]);
    box.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    try {
      const t = await pickFinalTx(browserIo, (s) => setSteps((x) => [...x, s]));
      setTrace(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The trace could not finish.");
    } finally {
      setBusy(false);
    }
  }, [busy]);

  useEffect(() => {
    const on = () => void run();
    window.addEventListener(TRACE_EVENT, on);
    return () => window.removeEventListener(TRACE_EVENT, on);
  }, [run]);

  return (
    <div ref={box} className="scroll-mt-28" id="trace">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <button type="button" className="sx-btn-ink" onClick={run} disabled={busy} data-testid="trace-real">
          {busy ? "Reading both chains…" : trace ? "Trace another real tx" : "Trace a real tx"}
        </button>
        <span className="sx-note">Runs in your browser against public Robinhood Chain and Ethereum endpoints. No wallet.</span>
      </div>
      {steps.length ? (
        <ol className="mb-6 grid gap-1 font-mono text-[13px] text-[var(--color-muted)]" aria-live="polite" data-testid="trace-steps">
          {steps.map((s, i) => (
            <li key={i}>
              {String(i + 1).padStart(2, "0")} {s}
            </li>
          ))}
        </ol>
      ) : null}
      {error ? (
        <p className="sx-err mb-6 text-[16px]" role="alert">
          {error}
        </p>
      ) : null}
      <TraceCards trace={trace} />
      {trace ? (
        <p className="mt-6 text-[16px]" data-testid="trace-done">
          Traced <span className="sx-mono text-[14px]">{trace.tx.slice(0, 12)}…</span> in your browser.{" "}
          <Link className="sx-u" href={`/tx/${trace.tx}`}>
            Open its page
          </Link>{" "}
          to read it again, or to record its block on the beacon once a checkpoint covers it. A final result is not a guarantee about the transaction itself.
        </p>
      ) : null}
    </div>
  );
}

/** A hero button that starts the same check. */
export function TraceRealButton({ className = "sx-btn-sm", children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(TRACE_EVENT))} data-testid="hero-trace-real">
      {children}
    </button>
  );
}
