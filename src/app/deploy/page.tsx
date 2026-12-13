import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CHAIN } from "@/config/brand";
import { PARAMS } from "@/config/contracts";
import { DeployPanel } from "@/components/deploy/DeployPanel";
import bytecode from "@/lib/contracts/bytecode.json";

export const dynamic = "force-dynamic";
export const metadata = { title: "Deploy SettlixBeacon (local)", robots: { index: false, follow: false } };

// Owner tool, local only: on any public host this route is a 404.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export default async function DeployPage() {
  const host = (await headers()).get("host") ?? "";
  if (!LOCAL_HOST.test(host)) notFound();
  return (
    <div className="sx-wrap max-w-[900px] pb-16 pt-[140px]">
      <h1 className="sx-h2">Deploy SettlixBeacon</h1>
      <p className="sx-note mt-4">
        Local owner tool. Sends the creation code from src/lib/contracts/bytecode.json with the constructor arguments below to {CHAIN.name} (chain id {CHAIN.id}) from your own wallet. The publisher address cannot be changed after deployment. Afterwards, put the address, block, tx and publisher in src/config/contracts.ts (DEPLOYED) and run the explorer kit.
      </p>
      <dl className="sx-kv sx-card mt-6 p-5">
        <dt>sequencerInbox</dt>
        <dd className="sx-addr">{PARAMS.sequencerInbox}</dd>
        <dt>rollup</dt>
        <dd className="sx-addr">{PARAMS.rollup}</dd>
        <dt>parentChainId</dt>
        <dd className="sx-addr">{PARAMS.parentChainId}</dd>
        <dt>creation code sha256</dt>
        <dd className="sx-addr" data-testid="creation-sha">
          {bytecode.creationSha256}
        </dd>
      </dl>
      <DeployPanel />
    </div>
  );
}
