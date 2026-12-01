"use client";

import { useState } from "react";
import type { EvmWindow } from "@qorechain/evm";
import type { Address } from "viem";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  DIANA_CHAIN_ID,
  formatQorFromUqor,
  formatQorFromWei,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import type { AccountPqcStatus } from "@/lib/qorechain/network";
import { SANDBOX_CONTRACT, SANDBOX_OWNER } from "@/lib/sandbox";

interface QuantumReadinessPanelProps {
  mode: "sandbox" | "live";
  walletAddress: Address | null;
  walletName: string | null;
  chainId: number | null;
  balanceWei: bigint | null;
  pqcStatus: AccountPqcStatus | null;
  evmWindow: EvmWindow | null;
  contractAddress: string;
  onContractAddressChange: (addr: string) => void;
  lastHybridTxHash: string | null;
  isRefreshing: boolean;
  isOpeningWindow: boolean;
  isDeployingContract: boolean;
  qorexNativeDetected: boolean;
  onRefresh: () => void;
  onSwitchNetwork: () => void;
  onHybridCheckIn: () => void;
  onDeployContract: () => void;
  onResetSandbox: () => void;
  onConnectWallet: () => void;
}

export default function QuantumReadinessPanel({
  mode,
  walletAddress,
  walletName,
  chainId,
  balanceWei,
  pqcStatus,
  evmWindow,
  contractAddress,
  onContractAddressChange,
  lastHybridTxHash,
  isRefreshing,
  isOpeningWindow,
  isDeployingContract,
  qorexNativeDetected,
  onRefresh,
  onSwitchNetwork,
  onHybridCheckIn,
  onDeployContract,
  onResetSandbox,
  onConnectWallet,
}: QuantumReadinessPanelProps) {
  const [editingContract, setEditingContract] = useState(false);
  const [draftContract, setDraftContract] = useState(contractAddress);

  const wrongChain = mode === "live" && walletAddress && chainId !== null && chainId !== DIANA_CHAIN_ID;

  return (
    <section
      aria-label="Quantum readiness and network status"
      className="rounded-2xl bg-white border border-[#151615]/10 p-5 sm:p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[#151615]/8">
        <div>
          <h2 className="text-[17px] font-semibold text-[#151615] tracking-tight">
            {mode === "sandbox"
              ? "Interactive Sandbox Environment"
              : "QoreChain Diana Testnet Readiness"}
          </h2>
          <p className="mt-1 text-sm text-[#696C64]">
            {mode === "sandbox"
              ? "Simulated Diana Testnet state with real client-side FIPS-204 ML-DSA-87 cryptography (@qorechain/pqc). Switch to Live Testnet anytime."
              : "Live inspection of your Coin-60 account, on-chain ML-DSA-87 key (0x…0a02), and hybrid-signed EVM authorisation window."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {mode === "sandbox" ? (
            <button
              type="button"
              onClick={onResetSandbox}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFF2E9] text-[#151615] text-xs font-medium hover:bg-[#e3e8db] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset sandbox</span>
            </button>
          ) : (
            <>
              {!walletAddress ? (
                <button
                  type="button"
                  onClick={onConnectWallet}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Connect QoreX</span>
                </button>
              ) : (
                <>
                  {wrongChain && (
                    <button
                      type="button"
                      onClick={onSwitchNetwork}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Switch to Diana (9800)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onHybridCheckIn}
                    disabled={isOpeningWindow || !qorexNativeDetected}
                    title="Send a 1 uqor hybrid-signed (secp256k1 + ML-DSA-87) self-transfer via QoreX"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2C3426] text-[#FAF9F5] text-xs font-medium hover:bg-[#1f261b] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {isOpeningWindow
                        ? "Signing hybrid tx…"
                        : "Hybrid Check-In (ML-DSA-87)"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={isRefreshing}
                    aria-label="Refresh on-chain status"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF2E9] text-[#151615] text-xs font-medium hover:bg-[#e3e8db] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* 4-Column Readiness Grid */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Column 1: Account Identity */}
        <div>
          <div className="text-xs text-[#696C64]">Active account (Coin 60)</div>
          <div className="mt-1.5 font-mono text-sm font-medium text-[#151615] tabular-nums">
            {mode === "sandbox"
              ? shortenAddress(SANDBOX_OWNER, 8, 6)
              : walletAddress
                ? shortenAddress(walletAddress, 8, 6)
                : "Not connected"}
          </div>
          <div className="mt-1 text-xs text-[#696C64] font-mono truncate">
            {mode === "sandbox"
              ? "475.00 QOR locked · Sandbox"
              : walletAddress
                ? `${balanceWei !== null ? `${formatQorFromWei(balanceWei)} QOR` : "—"} · ${walletName ?? "EVM Wallet"}`
                : "Use QoreX Ethereum (Coin 60)"}
          </div>
        </div>

        {/* Column 2: ML-DSA-87 Key Status (0x...0a02) */}
        <div>
          <div className="text-xs text-[#696C64]">ML-DSA-87 key (0x…0a02)</div>
          {mode === "sandbox" ? (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#16A34A]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Registered · PoP Proven</span>
              </div>
              <div className="mt-1 text-xs text-[#696C64]">
                Algorithm 1 (FIPS-204 Dilithium-5)
              </div>
            </>
          ) : !walletAddress ? (
            <div className="mt-1.5 text-sm text-[#696C64]">Awaiting wallet</div>
          ) : pqcStatus?.registered ? (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#16A34A]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Registered · {pqcStatus.possessionProven ? "PoP Proven" : "No PoP"}
                </span>
              </div>
              <div className="mt-1 text-xs text-[#696C64] font-mono truncate">
                {shortenAddress(pqcStatus.qorAddress, 10, 6)} · via {pqcStatus.source}
              </div>
            </>
          ) : (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#D97706]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Key not registered</span>
              </div>
              <div className="mt-1 text-xs text-[#696C64]">
                Register ML-DSA-87 in QoreX first
              </div>
            </>
          )}
        </div>

        {/* Column 3: EVM Authorisation Window */}
        <div>
          <div className="text-xs text-[#696C64]">EVM auth window (Hybrid)</div>
          {mode === "sandbox" ? (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#16A34A]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Open (Simulated)</span>
              </div>
              <div className="mt-1 text-xs text-[#696C64] font-mono tabular-nums">
                3,600 blks · 25 txs · 50 QOR cap
              </div>
            </>
          ) : !walletAddress ? (
            <div className="mt-1.5 text-sm text-[#696C64]">Awaiting wallet</div>
          ) : evmWindow?.live ? (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#16A34A]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Live window active</span>
              </div>
              <div className="mt-1 text-xs text-[#696C64] font-mono tabular-nums">
                {evmWindow.remainingBlocks.toString()} blks · {evmWindow.remainingTxs.toString()} txs ·{" "}
                {formatQorFromUqor(evmWindow.remainingValue)} QOR
              </div>
            </>
          ) : (
            <>
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#D97706]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Window closed</span>
              </div>
              <div className="mt-1 text-xs text-[#696C64]">
                Open inside QoreX extension → Any contract (e.g. 3600 blks, 30 txs, 5 QOR), then Refresh
              </div>
            </>
          )}
        </div>

        {/* Column 4: Contract Target */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#696C64]">
            <span>BrankassVault contract</span>
            {mode === "live" && (
              <button
                type="button"
                onClick={() => {
                  setDraftContract(contractAddress);
                  setEditingContract((v) => !v);
                }}
                className="underline underline-offset-2 hover:text-[#151615] cursor-pointer"
              >
                {editingContract ? "Cancel" : "Set address"}
              </button>
            )}
          </div>

          {mode === "live" && editingContract ? (
            <div className="mt-1.5 flex items-center gap-1.5">
              <input
                type="text"
                value={draftContract}
                onChange={(e) => setDraftContract(e.target.value)}
                placeholder="0x…"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#151615]/15 bg-[#FAF9F5] font-mono text-xs text-[#151615]"
              />
              <button
                type="button"
                onClick={() => {
                  onContractAddressChange(draftContract.trim());
                  setEditingContract(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#2C3426] text-[#FAF9F5] text-xs font-medium cursor-pointer shrink-0"
              >
                Save
              </button>
            </div>
          ) : (
            <>
              <div className="mt-1.5 font-mono text-sm font-medium text-[#151615] truncate">
                {mode === "sandbox"
                  ? shortenAddress(SANDBOX_CONTRACT, 8, 6)
                  : contractAddress
                    ? shortenAddress(contractAddress, 8, 6)
                    : "Not deployed yet"}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#696C64]">
                {mode === "sandbox" ? (
                  <span>Local sandbox verifier</span>
                ) : contractAddress ? (
                  <>
                    <span>Diana Testnet (9800)</span>
                    {walletAddress && (
                      <button
                        type="button"
                        onClick={onDeployContract}
                        disabled={isDeployingContract}
                        className="underline underline-offset-2 hover:text-[#151615] disabled:opacity-50 cursor-pointer"
                      >
                        {isDeployingContract ? "Deploying…" : "Deploy new"}
                      </button>
                    )}
                  </>
                ) : walletAddress ? (
                  <button
                    type="button"
                    onClick={onDeployContract}
                    disabled={isDeployingContract || !evmWindow?.live}
                    title={
                      evmWindow?.live
                        ? "Deploy BrankassVault directly via QoreX"
                        : "Open an EVM authorisation window first"
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FA7F62] text-[#151615] text-[11px] font-semibold hover:bg-[#f57456] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span>
                      {isDeployingContract
                        ? "Deploying contract…"
                        : "Deploy Vault Contract"}
                    </span>
                  </button>
                ) : (
                  <span>Connect QoreX to deploy or set 0x…</span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Latest Hybrid-Signed Transaction Proof Strip (if present) */}
      {lastHybridTxHash && (
        <div className="mt-5 pt-4 border-t border-[#151615]/8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#696C64]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#151615]">Latest hybrid-signed proof</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#151615]">
              {shortenAddress(lastHybridTxHash, 12, 10)}
            </span>
            <span aria-hidden="true">·</span>
            <span>secp256k1 + ML-DSA-87</span>
          </div>
          {mode === "live" && (
            <a
              href={txExplorerUrl(lastHybridTxHash)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#151615] hover:text-[#FA7F62] transition-colors whitespace-nowrap"
            >
              <span>Inspect on Explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
