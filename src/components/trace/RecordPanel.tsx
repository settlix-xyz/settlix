"use client";

import { useEffect, useState } from "react";
import { encodeFunctionData } from "viem";
import { CHAIN, explorerTx } from "@/config/brand";
import { CONTRACTS, beaconLive } from "@/config/contracts";
import { BEACON_ABI } from "@/lib/abi";
import { explain, precheck, read, waitForReceipt } from "@/lib/client";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";

const STAGE = ["none", "Posted", "Final"] as const;

/*
 * Record this block's stage on SettlixBeacon from the visitor's own wallet. The stage written comes from the contract's
 * checkpoints, never from this page: previewRecord shows what would be written, and the call reverts if nothing is new.
 */
export function RecordPanel({ block }: { block: number }) {
  const w = useWallet();
  const modal = useWalletModal();
  const [preview, setPreview] = useState<{ would: number; existing: number; covered: boolean; index: bigint; supported: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [hash, setHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = beaconLive();

  useEffect(() => {
    if (!live) return;
    Promise.all([
      read<readonly [number, number, boolean, bigint]>({ to: CONTRACTS.beacon, abi: BEACON_ABI, fn: "previewRecord", args: [BigInt(block)] }),
      read<readonly [number, boolean, bigint, unknown]>({ to: CONTRACTS.beacon, abi: BEACON_ABI, fn: "stageOf", args: [BigInt(block)] }),
    ])
      .then(([[would, existing, covered, index], [supported]]) => setPreview({ would, existing, covered, index, supported }))
      .catch(() => setMsg("The beacon could not be read right now."));
  }, [block, live, hash]);

  if (!live)
    return (
      <p className="sx-note" data-testid="record-off">
        Recording on chain opens once the SettlixBeacon contract is deployed. It is written and tested but not on {CHAIN.name} yet.
      </p>
    );

  const nothing = preview && (!preview.covered || preview.would <= preview.existing);
  async function record() {
    if (!w.address) return modal.open();
    if (!preview) return;
    setBusy(true);
    setMsg("");
    try {
      const data = encodeFunctionData({ abi: BEACON_ABI, functionName: "recordWithHint", args: [BigInt(block), preview.index] } as never);
      await precheck(w.address, CONTRACTS.beacon, data);
      const h = await w.sendTransaction({ to: CONTRACTS.beacon, data });
      setMsg("Sent. Waiting for the block…");
      const r = await waitForReceipt(h, 120_000);
      setHash(h);
      setMsg(r.ok ? `Recorded in block ${r.blockNumber.toLocaleString("en-US")}.` : "The transaction failed on chain.");
    } catch (e) {
      setMsg(explain(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3" data-testid="record-panel">
      <p className="text-[16px]">
        {preview
          ? preview.covered
            ? `The beacon's checkpoints put this block at ${STAGE[preview.supported]}; its record says ${STAGE[preview.existing]}.`
            : "No beacon checkpoint covers this block yet; the publisher has not reached it."
          : "Reading the beacon…"}
      </p>
      <button type="button" className="sx-btn-ink justify-self-start" onClick={record} disabled={busy || !preview || Boolean(nothing)} data-testid="record-btn">
        {!w.address ? "Connect a wallet to record" : nothing ? "Nothing new to record" : `Record ${STAGE[preview?.would ?? 0]} on chain`}
      </button>
      {msg ? (
        <p className="sx-note" data-testid="record-status">
          {msg}
        </p>
      ) : null}
      {hash ? (
        <a className="sx-u sx-addr" href={explorerTx(hash)} target="_blank" rel="noreferrer" data-testid="record-tx">
          {hash}
        </a>
      ) : null}
      <p className="sx-note">You pay the gas. Recording does not change the transaction or its finality; it keeps what the checkpoints said on chain.</p>
    </div>
  );
}
