import type { Metadata } from "next";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { beaconSentence } from "@/config/contracts";

/** Share image version: bump when src/app/opengraph-image.jpg changes. */
export const OG_V = "ce6e9a0c";
export const OG_ALT = `${BRAND.name}: when a Robinhood Chain transaction was sequenced, posted to Ethereum, and finalized.`;

export const HOME_TITLE = `${BRAND.name} | Is your Robinhood Chain transaction posted to Ethereum, and final?`;
export const HOME_DESCRIPTION = `Paste a Robinhood Chain transaction hash. ${BRAND.name} shows when the sequencer accepted it, which batch carried its block to Ethereum (with the Ethereum transaction), and whether that Ethereum block is final, read live from both chains. ${beaconSentence()}`;

export function pageMeta({ path, title, description, noindex = false }: { path: string; title: string; description: string; noindex?: boolean }): Metadata {
  const url = `${BRAND.url}${path === "/" ? "" : path}`;
  const images = [{ url: `/opengraph-image.jpg?v=${OG_V}`, width: 1200, height: 630, alt: OG_ALT }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: BRAND.name, title, description, locale: "en_US", images },
    twitter: {
      card: "summary_large_image",
      ...(BRAND.hasX ? { site: BRAND.xHandle, creator: BRAND.xHandle } : {}),
      title,
      description,
      images: [{ url: `/opengraph-image.jpg?v=${OG_V}`, alt: OG_ALT }],
    },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

export const siteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: BRAND.name,
  url: BRAND.url,
  description: HOME_DESCRIPTION,
  ...(BRAND.hasX || hasGithub ? { sameAs: [...(BRAND.hasX ? [BRAND.x] : []), ...(hasGithub ? [BRAND.github] : [])] } : {}),
  about: { "@type": "Thing", name: `Settlement of ${CHAIN.name} transactions on Ethereum` },
};

export function faqLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}

/** JSON-LD as an inline script body; "<" escaped so text can never close the tag. */
export const ldJson = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
