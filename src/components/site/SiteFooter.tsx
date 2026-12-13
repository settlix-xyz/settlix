import Link from "next/link";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { PARENT, SEQUENCER_INBOX } from "@/config/chainfacts";
import { FOOTER_LINKS, NAV } from "@/config/nav";
import { BlocksIcon, EthIcon, GithubIcon, XIcon } from "@/components/site/Icons";
import { Mark } from "@/components/site/Mark";
import { CaPill } from "@/components/site/CaPill";
import { TxField } from "@/components/site/TxField";

/* Rounded black footer frame: a transaction field (left), explorer icons (centre), mono links (right), a divider, the large mark. */
export function SiteFooter() {
  return (
    <footer className="sx-dark sx-frame" data-testid="footer">
      <div className="px-5 pb-16 pt-10 md:px-10">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-[1fr_auto_1fr]">
          <TxField variant="footer" testid="footer-tx" />
          <div className="flex items-center gap-6 md:justify-center">
            <a className="sx-link" href={CHAIN.explorer} target="_blank" rel="noreferrer" aria-label={`${CHAIN.name} explorer`}>
              <BlocksIcon size={24} />
            </a>
            <a className="sx-link" href={`${PARENT.explorer}/address/${SEQUENCER_INBOX}`} target="_blank" rel="noreferrer" aria-label="The SequencerInbox on Etherscan">
              <EthIcon size={24} />
            </a>
            {BRAND.hasX ? (
              <a className="sx-link" href={BRAND.x} target="_blank" rel="noreferrer" aria-label={`${BRAND.name} on X`}>
                <XIcon size={22} />
              </a>
            ) : null}
            {hasGithub ? (
              <a className="sx-link" href={BRAND.github} target="_blank" rel="noreferrer" aria-label="Source code">
                <GithubIcon size={22} />
              </a>
            ) : null}
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 font-mono text-[14px] md:justify-end">
            {[...NAV, ...FOOTER_LINKS].map((l) => (
              <Link key={l.href} href={l.href} className="sx-link">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-8 border-t border-[var(--color-line)] pt-8">
          <div className="mx-auto max-w-[560px]">
            <CaPill />
          </div>
          <p className="mx-auto mt-6 max-w-[720px] text-center text-[14px] leading-relaxed text-[var(--color-muted)]">
            {BRAND.name} reads Robinhood Chain and Ethereum and reports what they say. It does not settle, hold or move anything, and a final result is not a guarantee.
          </p>
          <div className="mt-12 grid place-items-center text-[#bdbdbd]">
            <Mark size={140} />
          </div>
        </div>
      </div>
    </footer>
  );
}
