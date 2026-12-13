import "server-only";
import { getStore } from "@/lib/server/store";
import type { Board } from "@/lib/server/board";

/*
 * Lag history: the first board read in each UTC hour is kept as one row (medians, batches per hour, lags, finalized block).
 * Only values that were read from the chains go in; an hour with no visit has no row, and the page shows the gap as missing,
 * never filled in. Shared store when configured (kept 120 days), else this server's memory (lost on restart; the page says so).
 */
export type HourRow = {
  hour: string;
  readAt: number;
  batchesUsed: number;
  medianWaitOldest: number | null;
  medianWaitNewest: number | null;
  perHour: number | null;
  lagSec: number | null;
  finalityLagSec: number | null;
  finalizedAll: boolean;
};

const mem = new Map<string, HourRow>();
const hourOf = (t: number) => new Date(t).toISOString().slice(0, 13);

export async function rememberHour(b: Board): Promise<void> {
  const hour = hourOf(b.readAt);
  if (mem.has(hour)) return;
  const row: HourRow = {
    hour,
    readAt: b.readAt,
    batchesUsed: b.stats.batchesUsed,
    medianWaitOldest: b.stats.medianWaitOldest,
    medianWaitNewest: b.stats.medianWaitNewest,
    perHour: b.window.perHour,
    lagSec: b.lagSec,
    finalityLagSec: b.eth.finalityLagSec,
    finalizedAll: b.batches.length > 0 && b.batches.filter((r) => r.parentTime < b.readAt / 1000 - 3600).every((r) => r.final),
  };
  mem.set(hour, row);
  if (mem.size > 24 * 30) mem.delete(mem.keys().next().value as string);
  const store = getStore();
  if (!store) return;
  try {
    await store.setNx(`hist:${hour}`, JSON.stringify(row), 120 * 86_400);
  } catch {
    // memory copy only
  }
}

export async function readHistory(hours = 24 * 14): Promise<{ rows: HourRow[]; hoursAsked: number; source: "shared store" | "memory" }> {
  const now = Date.now();
  const keys = Array.from({ length: hours }, (_, i) => hourOf(now - i * 3_600_000));
  const store = getStore();
  if (store) {
    try {
      const vals = await store.mget(keys.map((k) => `hist:${k}`));
      const rows = vals.flatMap((v) => {
        try {
          return v ? [JSON.parse(v) as HourRow] : [];
        } catch {
          return [];
        }
      });
      return { rows, hoursAsked: hours, source: "shared store" };
    } catch {
      // fall through
    }
  }
  return { rows: keys.flatMap((k) => (mem.has(k) ? [mem.get(k)!] : [])), hoursAsked: hours, source: "memory" };
}
