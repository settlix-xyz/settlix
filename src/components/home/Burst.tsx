"use client";

import { useEffect, useRef, useState } from "react";

export type BurstBar = { batch: number; wait: number | null; final: boolean };

const N = 16;
const C = 300;
const R0 = 96; // where bars start
const MIN = 70;
const MAX = 160;
const W = 34;

/*
 * The hero diagram: one outlined bar per recent sequencer batch, newest at the top, clockwise to older. Bar length = how long the
 * batch's oldest block waited before its Ethereum transaction (seconds, printed at the tip); a solid end cap marks a batch whose
 * Ethereum block is final. The small knob inside the hub steps around and lights each bar in turn, as in the reference. Paused
 * off screen and in hidden tabs; still under reduced motion. Without data the bars are drawn at one length with no numbers.
 */
export function Burst({ bars }: { bars: BurstBar[] }) {
  const [on, setOn] = useState(0);
  const ref = useRef<SVGSVGElement>(null);
  const list: (BurstBar | null)[] = Array.from({ length: N }, (_, i) => bars[i] ?? null);
  const waits = bars.map((b) => b.wait ?? 0).filter((w) => w > 0);
  const max = waits.length ? Math.max(...waits) : 1;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (ref.current) io.observe(ref.current);
    const t = setInterval(() => {
      if (visible && document.visibilityState === "visible") setOn((x) => (x + 1) % N);
    }, 450);
    return () => {
      clearInterval(t);
      io.disconnect();
    };
  }, []);

  const angle = (i: number) => -90 + (360 / N) * i;

  return (
    <svg ref={ref} viewBox="0 0 600 600" className="sx-burst h-auto w-full" role="img" aria-label={bars.length ? `Waits of the ${bars.length} newest batches, in seconds` : "Batch diagram (no data loaded)"} data-testid="burst">
      {list.map((b, i) => {
        const len = b && b.wait !== null ? MIN + ((MAX - MIN) * Math.min(b.wait, max)) / max : 120;
        const lit = i === on;
        return (
          <g key={i} transform={`rotate(${angle(i)} ${C} ${C})`}>
            <rect className={`bar ${lit ? "on" : ""}`} x={C + R0} y={C - W / 2} width={len * (lit ? 1.06 : 1)} height={W} />
            {b?.final ? <rect x={C + R0 + len * (lit ? 1.06 : 1) - 3} y={C - W / 2} width={3} height={W} fill="currentColor" fillOpacity={lit ? 1 : 0.45} /> : null}
            {b && b.wait !== null ? (
              <text className={`lbl ${lit ? "on" : ""}`} x={C + R0 + len + 10} y={C + 3} transform={angle(i) > 90 || angle(i) < -90 ? `rotate(180 ${C + R0 + len + 18} ${C})` : undefined}>
                {Math.round(b.wait)}
              </text>
            ) : null}
          </g>
        );
      })}
      <circle className="ring" cx={C} cy={C} r={84} />
      <circle className="ring" cx={C} cy={C} r={70} strokeOpacity={0.9} />
      <circle className="ring" cx={C} cy={C} r={66} />
      <g className="knob" style={{ transform: `rotate(${angle(on) + 90}deg)` }}>
        <circle cx={C} cy={C - 40} r={17} fill="none" stroke="currentColor" />
      </g>
    </svg>
  );
}
