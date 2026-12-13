import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";

export default function NotFound() {
  return (
    <PageHero eyebrow="404" title="Nothing at this address" lede="This page does not exist. To trace a transaction, paste its hash on the home page.">
      <Link href="/" className="sx-btn-light">
        Trace a transaction
      </Link>
    </PageHero>
  );
}
