import "server-only";
import { getStore } from "@/lib/server/store";

/*
 * Counts transaction checks made on this site: a total and one counter per UTC day. Nothing else is kept: no hash, no address,
 * no IP. Without a shared store the counts live in this server's memory and reset on restart (the page says which).
 */
const mem = { total: 0, days: new Map<string, number>() };
const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

export async function countCheck(): Promise<void> {
  const d = day();
  mem.total++;
  mem.days.set(d, (mem.days.get(d) ?? 0) + 1);
  const store = getStore();
  if (!store) return;
  try {
    await store.incr("checks:total");
    await store.incrEx(`checks:day:${d}`, 120 * 86_400);
  } catch {
    // memory copy only
  }
}

export async function checkCounts(days = 14): Promise<{ total: number; byDay: { day: string; count: number }[]; source: "shared store" | "memory" }> {
  const keys = Array.from({ length: days }, (_, i) => day(Date.now() - i * 86_400_000));
  const store = getStore();
  if (store) {
    try {
      const [total, ...vals] = await store.mget(["checks:total", ...keys.map((k) => `checks:day:${k}`)]);
      return { total: Number(total ?? 0), byDay: keys.map((k, i) => ({ day: k, count: Number(vals[i] ?? 0) })), source: "shared store" };
    } catch {
      // fall through
    }
  }
  return { total: mem.total, byDay: keys.map((k) => ({ day: k, count: mem.days.get(k) ?? 0 })), source: "memory" };
}
