type Item = { href: string; label: string };

/** Header links, in the order they appear (the reference keeps two text links on the right; ours carries the product pages). */
export const NAV: Item[] = [
  { href: "/board", label: "Board" },
  { href: "/batches", label: "Batches" },
  { href: "/method", label: "Method" },
  { href: "/evidence", label: "Evidence" },
];

/** Footer links (mono, right column). */
export const FOOTER_LINKS: Item[] = [
  { href: "/roadmap", label: "Roadmap" },
  { href: "/token", label: "$STLX" },
  { href: "/api/proof", label: "/api/proof" },
  { href: "/llms.txt", label: "llms.txt" },
];

/** Every public route, for the sitemap. */
export const ROUTES = ["/", "/board", "/batches", "/method", "/evidence", "/roadmap", "/token"];
