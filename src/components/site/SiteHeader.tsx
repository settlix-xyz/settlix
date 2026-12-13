"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHAIN } from "@/config/brand";
import { SEQUENCER_INBOX, PARENT } from "@/config/chainfacts";
import { NAV } from "@/config/nav";
import { NavWallet } from "@/components/wallet/WalletButton";
import { BlocksIcon, CloseIcon, EthIcon, MenuIcon } from "@/components/site/Icons";
import { Mark, Wordmark } from "@/components/site/Mark";
import { useFocusTrap } from "@/components/site/useFocusTrap";

/*
 * Two headers, as in the reference: one sits inside the black hero frame at the top of every page (logo, two explorer icon
 * links, page links, wallet), and a white bar slides down from the top once the hero has scrolled away. On phones: logo + a
 * round menu button that opens a fullscreen menu.
 */
export function SiteHeader() {
  const path = usePathname();
  const [fixed, setFixed] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const hero = document.querySelector("[data-hero]");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setFixed(!e.isIntersecting), { rootMargin: "-80px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, [path]);


  const links = (
    <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className="sx-navlink" aria-current={path === n.href ? "page" : undefined}>
          {n.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      <header className="sx-dark pointer-events-none absolute inset-x-0 top-0 z-40 bg-transparent" style={{ background: "transparent" }}>
        <div className="pointer-events-auto mx-3 mt-3 flex items-center justify-between gap-4 px-5 pt-6 md:px-10 md:pt-12">
          <div className="flex min-w-0 items-center gap-10">
            <Link href="/" aria-label="SETTLIX home" className="sx-link shrink-0">
              <Wordmark size={34} />
            </Link>
            <div className="hidden items-center gap-6 lg:flex">
              <a className="sx-link" href={CHAIN.explorer} target="_blank" rel="noreferrer" aria-label={`${CHAIN.name} explorer`} title={`${CHAIN.name} explorer`}>
                <BlocksIcon size={22} />
              </a>
              <a className="sx-link" href={`${PARENT.explorer}/address/${SEQUENCER_INBOX}`} target="_blank" rel="noreferrer" aria-label="The SequencerInbox on Etherscan" title="The SequencerInbox on Etherscan">
                <EthIcon size={22} />
              </a>
            </div>
          </div>
          <div className="flex items-center gap-6">
            {links}
            <div className="hidden md:block">
              <NavWallet label="Connect wallet" />
            </div>
            <button type="button" className="sx-burger md:hidden" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)} data-testid="menu-open">
              <MenuIcon size={18} />
            </button>
          </div>
        </div>
      </header>

      <div className={`sx-fixednav ${fixed ? "on" : ""}`} aria-hidden={!fixed} inert={!fixed}>
        <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-12">
          <Link href="/" aria-label="SETTLIX home" className="sx-link">
            <Wordmark size={30} />
          </Link>
          <div className="flex items-center gap-6">
            {links}
            <div className="hidden md:block">
              <NavWallet label="Connect wallet" />
            </div>
            <button type="button" className="sx-burger md:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>
              <MenuIcon size={18} />
            </button>
          </div>
        </div>
      </div>

      {menu ? <MobileMenu path={path} onClose={() => setMenu(false)} /> : null}
    </>
  );
}

function MobileMenu({ path, onClose }: { path: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true, onClose);
  return (
    <div ref={box} className="sx-mobilemenu sx-dark" role="dialog" aria-modal="true" aria-label="Menu" data-testid="mobile-menu">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="SETTLIX home" onClick={onClose}>
          <Mark size={34} />
        </Link>
        <button type="button" className="sx-burger" aria-label="Close menu" onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>
      <nav aria-label="Mobile" className="grid gap-3">
        <Link href="/" className="big" aria-current={path === "/" ? "page" : undefined} onClick={onClose}>
          Trace
        </Link>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="big" aria-current={path === n.href ? "page" : undefined} onClick={onClose}>
            {n.label}
          </Link>
        ))}
      </nav>
      <div>
        <NavWallet label="Connect wallet" />
      </div>
    </div>
  );
}
