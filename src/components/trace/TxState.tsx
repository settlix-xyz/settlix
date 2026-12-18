"use client";

import { createContext, useContext, useState } from "react";
import type { Trace } from "@/lib/settle";
import { TraceMeta } from "@/components/trace/TraceCards";

/* One trace for the whole transaction page, so the title, the stage cards and the details change together after a re-read. */
const Ctx = createContext<{ trace: Trace | null; setTrace: (t: Trace) => void }>({ trace: null, setTrace: () => {} });
export const useTxTrace = () => useContext(Ctx);

export function TxProvider({ initial, children }: { initial: Trace | null; children: React.ReactNode }) {
  const [trace, setTrace] = useState<Trace | null>(initial);
  return <Ctx.Provider value={{ trace, setTrace }}>{children}</Ctx.Provider>;
}

export function TxHeadline() {
  const { trace } = useTxTrace();
  return <>{!trace ? "Could not be read just now" : !trace.found ? "Not found on Robinhood Chain" : trace.final ? "Final on Ethereum" : trace.posted ? "Posted, not final yet" : "Sequenced, not posted yet"}</>;
}

export function TxMeta() {
  const { trace } = useTxTrace();
  return trace ? <TraceMeta trace={trace} /> : null;
}
