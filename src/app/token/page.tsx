import { BRAND, LAUNCHPAD, TOKEN, buyUrl } from "@/config/brand";
import { pageMeta } from "@/lib/seo";
import { PageHero, Block } from "@/components/site/PageHero";
import { CaPill } from "@/components/site/CaPill";

export const metadata = pageMeta({ path: "/token", title: `${BRAND.symbol} | ${BRAND.name}`, description: `${BRAND.symbol}, the ${BRAND.name} token: address, status and token features (Concept).` });

export default function TokenPage() {
  return (
    <>
      <PageHero eyebrow="Token" title={`${BRAND.symbol}, the ${BRAND.name} token`} lede={TOKEN.isLive ? "The only address is the one below." : "Not launched yet. Any token using the name before this page shows an address is not ours."}>
        <div className="max-w-[640px]">
          <CaPill testid="token-ca" />
        </div>
      </PageHero>
      <Block title="Tracing is free">
        <p className="sx-body max-w-[1000px]">Every trace, the board, the batches and the evidence page work without the token and without a wallet. Nothing on the site needs {BRAND.symbol}.</p>
      </Block>
      <Block title="Token features (Concept)">
        <ul className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
          <li className="sx-card p-5">
            <span className="sx-badge">Concept</span>
            <h3 className="mt-6 text-[24px] leading-[1.15]">&ldquo;Your tx is final&rdquo; notifications</h3>
            <p className="mt-3 text-[16px] text-[var(--color-muted)]">Watch a hash and be told when its batch is final on Ethereum. Not built.</p>
          </li>
          <li className="sx-card p-5">
            <span className="sx-badge">Concept</span>
            <h3 className="mt-6 text-[24px] leading-[1.15]">Trace API paid in {BRAND.symbol}</h3>
            <p className="mt-3 text-[16px] text-[var(--color-muted)]">Higher limits for desks and bots. Not built; single traces stay free.</p>
          </li>
        </ul>
      </Block>
      <Block title="What the token is not" className="mb-12">
        <ul className="sx-body grid max-w-[1000px] list-disc gap-2 pl-6">
          <li>No promise of value, price or return.</li>
          <li>No role in the SettlixBeacon contract: it has no fee and does not know the token.</li>
          <li>
            {TOKEN.isLive ? (
              <>
                Launched on{" "}
                <a className="sx-link" href={buyUrl()} target="_blank" rel="noreferrer">
                  {LAUNCHPAD.name}
                </a>
                . The address is shown here and in llms.txt; we never send it first by direct message.
              </>
            ) : (
              "Launch venue: TBA. The address appears here and in llms.txt at launch; we never send it first by direct message."
            )}
          </li>
        </ul>
      </Block>
    </>
  );
}
