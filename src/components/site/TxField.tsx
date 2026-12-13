"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, ArrowRight } from "@/components/site/Icons";

const HASH = /^0x[0-9a-fA-F]{64}$/;

/* A transaction hash field that opens /tx/<hash>. "pill" = the hero's pill; "footer" = the footer's round-button field. */
export function TxField({ variant = "pill", testid = "tx-field" }: { variant?: "pill" | "footer"; testid?: string }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [bad, setBad] = useState(false);
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const h = v.trim();
    if (!HASH.test(h)) {
      setBad(true);
      return;
    }
    router.push(`/tx/${h.toLowerCase()}`);
  };
  if (variant === "footer") {
    return (
      <form onSubmit={go} className="flex w-full max-w-[308px] items-center gap-2 rounded-full border border-[var(--color-line2)] py-1 pl-4 pr-1" data-testid={testid}>
        <label className="sr-only" htmlFor={`${testid}-in`}>Robinhood Chain transaction hash</label>
        <input id={`${testid}-in`} value={v} onChange={(e) => (setV(e.target.value), setBad(false))} placeholder="Trace a transaction hash" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--color-faint)]" spellCheck={false} autoComplete="off" aria-invalid={bad} />
        <button type="submit" aria-label="Trace" className="grid h-10 w-10 place-items-center rounded-full bg-white text-black">
          <ArrowRight size={16} />
        </button>
      </form>
    );
  }
  return (
    <form onSubmit={go} className="w-full" data-testid={testid}>
      <div className="sx-pill-dark">
        <label htmlFor={`${testid}-in`} className="shrink-0">Trace:</label>
        <input id={`${testid}-in`} value={v} onChange={(e) => (setV(e.target.value), setBad(false))} placeholder="paste a Robinhood Chain tx hash" spellCheck={false} autoComplete="off" aria-invalid={bad} aria-describedby={bad ? `${testid}-err` : undefined} />
        <button type="submit" aria-label="Trace this transaction" className="grid h-8 w-8 shrink-0 place-items-center">
          <ArrowUpRight size={16} />
        </button>
      </div>
      {bad ? (
        <p id={`${testid}-err`} className="mt-2 font-mono text-[13px] text-[#f0b4ae]">
          A transaction hash is 0x followed by 64 hex characters.
        </p>
      ) : null}
    </form>
  );
}
