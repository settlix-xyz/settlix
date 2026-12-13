import Link from "next/link";
import { notFound } from "next/navigation";
import { HASH, traceTx, type Trace } from "@/lib/settle";
import { serverIo } from "@/lib/server/io";
import { countCheck } from "@/lib/server/checks";
import { NOT_A_GUARANTEE } from "@/lib/copy";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";
import { TraceMeta } from "@/components/trace/TraceCards";
import { Recheck } from "@/components/trace/Recheck";
import { RecordPanel } from "@/components/trace/RecordPanel";
import { TxField } from "@/components/site/TxField";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ hash: string }> };

export async function generateMetadata({ params }: P) {
  const { hash } = await params;
  return pageMeta({ path: `/tx/${hash}`, title: `Transaction ${hash.slice(0, 10)}…`, description: "When this Robinhood Chain transaction was sequenced, posted to Ethereum, and finalized, read live from both chains.", noindex: true });
}

export default async function TxPage({ params }: P) {
  const { hash: raw } = await params;
  if (!HASH.test(raw)) notFound();
  const hash = raw.toLowerCase();
  let trace: Trace | null = null;
  let failed = false;
  try {
    trace = await traceTx(serverIo, hash);
    if (trace.found) await countCheck();
  } catch {
    failed = true;
  }
  const headline = !trace ? "Could not be read just now" : !trace.found ? "Not found on Robinhood Chain" : trace.final ? "Final on Ethereum" : trace.posted ? "Posted, not final yet" : "Sequenced, not posted yet";
  return (
    <>
      <PageHero eyebrow="Transaction" title={headline} lede={<span className="sx-mono text-[16px] [overflow-wrap:anywhere]">{hash}</span>}>
        <div className="max-w-[560px]">
          <TxField testid="tx-again" />
        </div>
      </PageHero>
      <section className="sx-section sx-wrap" data-testid="tx-result" data-final={trace?.final ? "yes" : "no"}>
        {failed ? <p className="sx-err mb-6">A chain read failed on the server. The button below reads again from your browser.</p> : null}
        {trace && !trace.found ? (
          <p className="mb-6 text-[18px]">
            Robinhood Chain has no receipt for this hash. It may be on another chain, still pending, or mistyped. <Link className="sx-u" href="/">Back to the trace</Link>.
          </p>
        ) : null}
        <Recheck tx={hash} initial={trace} />
        <p className="sx-note mt-6 max-w-[900px]">{NOT_A_GUARANTEE}</p>
      </section>
      {trace?.found ? (
        <>
          <Block title="Details">
            <TraceMeta trace={trace} />
          </Block>
          {trace.block ? (
            <Block title="Record on chain" className="mb-12">
              <RecordPanel block={trace.block.number} />
            </Block>
          ) : null}
        </>
      ) : null}
    </>
  );
}
