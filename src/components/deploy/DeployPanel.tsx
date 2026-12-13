"use client";

import { useState } from "react";
import { encodeAbiParameters } from "viem";
import { explorerAddress, isAddress } from "@/config/brand";
import { PARAMS } from "@/config/contracts";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { explain, waitForReceipt } from "@/lib/client";
import bytecode from "@/lib/contracts/bytecode.json";

/* SettlixBeacon constructor: (address publisher, address sequencerInbox, address rollup, uint64 parentChainId). */
export function DeployPanel() {
  const w = useWallet();
  const modal = useWalletModal();
  const [publisher, setPublisher] = useState("");
  const [msg, setMsg] = useState("");
  const [addr, setAddr] = useState<string | null>(null);
  async function deploy() {
    if (!w.address) return modal.open();
    if (!isAddress(publisher)) return setMsg("Enter the publisher address (0x followed by 40 hex characters).");
    try {
      const args = encodeAbiParameters(
        [{ type: "address" }, { type: "address" }, { type: "address" }, { type: "uint64" }],
        [publisher, PARAMS.sequencerInbox, PARAMS.rollup, BigInt(PARAMS.parentChainId)],
      );
      const data = bytecode.SettlixBeacon + args.slice(2);
      setMsg("Estimating gas…");
      const hash = await w.sendTransaction({ data });
      setMsg(`Sent ${hash}. Waiting for the block…`);
      const r = await waitForReceipt(hash, 300_000);
      setAddr(r.contractAddress);
      setMsg(r.ok ? `Deployed in block ${r.blockNumber}, tx ${hash}` : `Failed on chain, tx ${hash}`);
    } catch (e) {
      setMsg(explain(e));
    }
  }
  return (
    <div className="mt-6 grid gap-3">
      <label className="grid gap-1">
        <span className="qs-label">publisher (immutable)</span>
        <input value={publisher} onChange={(e) => setPublisher(e.target.value.trim())} className="rounded-lg border border-[var(--color-line2)] px-3 py-2 font-mono text-[14px]" placeholder="0x…" spellCheck={false} data-testid="deploy-publisher" />
      </label>
      <button type="button" className="sx-btn-ink justify-self-start" onClick={deploy} data-testid="deploy-btn">
        {w.address ? "Deploy SettlixBeacon" : "Connect a wallet"}
      </button>
      {msg ? (
        <p className="sx-note" data-testid="deploy-status">
          {msg}
        </p>
      ) : null}
      {addr ? (
        <a className="sx-u sx-addr" href={explorerAddress(addr)} target="_blank" rel="noreferrer" data-testid="deploy-address">
          {addr}
        </a>
      ) : null}
    </div>
  );
}
