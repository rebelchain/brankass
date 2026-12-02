"use client";

import { useState } from "react";
import type { EvmWindow } from "@qorechain/evm";
import { formatEther } from "viem";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  HeartPulse,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  DIANA_CHAIN_ID,
  addressExplorerUrl,
  shortenAddress,
} from "@/lib/qorechain/config";
import type { AccountPqcStatus } from "@/lib/qorechain/network";
import { SANDBOX_OWNER } from "@/lib/sandbox";

function formatQorAmount(wei: bigint, decimals = 2): string {
  const value = Number(formatEther(wei));
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

interface QuantumReadinessPanelProps {
  mode: "sandbox" | "live";
  activeTab: "vaults" | "create" | "veto";
  totalActiveWei: bigint;
  activeVaultCount: number;
  totalVaultCount: number;
  walletAddress: string | null;
  walletName: string | null;
  chainId: number | null;
  balanceWei: bigint | null;
  pqcStatus: AccountPqcStatus | null;
  evmWindow: EvmWindow | null;
  lastHybridTxHash: string | null;
  isSigningHybrid: boolean;
  qorexNativeDetected: boolean;
  onNavigateTab: (tab: "vaults" | "create" | "veto") => void;
  onSwitchNetwork: () => void;
  onHybridCheckIn: () => void;
  onConnectWallet: () => void;
  onScenarioHeartbeat: () => void;
  onScenarioClaim: () => void;
  onScenarioVetoDrill: () => void;
}

export default function QuantumReadinessPanel({
  mode,
  totalActiveWei,
  activeVaultCount,
  totalVaultCount,
  walletAddress,
  walletName,
  chainId,
  balanceWei,
  pqcStatus,
  evmWindow,
  lastHybridTxHash,
  isSigningHybrid,
  qorexNativeDetected,
  onSwitchNetwork,
  onHybridCheckIn,
  onConnectWallet,
  onScenarioHeartbeat,
  onScenarioClaim,
  onScenarioVetoDrill,
}: QuantumReadinessPanelProps) {
  const isSandbox = mode === "sandbox";
  const isWrongChain = !isSandbox && walletAddress !== null && chainId !== null && chainId !== DIANA_CHAIN_ID;
  const pqcRegistered = isSandbox ? true : Boolean(pqcStatus?.registered);
  const pqcPopProven = isSandbox ? true : Boolean(pqcStatus?.possessionProven);
  const evmOpen = isSandbox ? true : Boolean(evmWindow?.live);
  const [guideToggle, setGuideToggle] = useState<boolean | null>(null);
  const [copiedContract, setCopiedContract] = useState(false);

  const showWindowGuide = guideToggle !== null ? guideToggle : !isSandbox && !evmOpen;

  function handleCopyContract() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(DEPLOYED_DIANA_CONTRACT_ADDRESS).catch(() => {});
      setCopiedContract(true);
      window.setTimeout(() => setCopiedContract(false), 1800);
    }
  }

  const windowFillPct = isSandbox
    ? 86
    : evmWindow?.live
      ? Math.max(12, Math.min(100, Math.round((Number(evmWindow.remainingBlocks) / 3600) * 100)))
      : 0;

  return (
    <section
      aria-label="Quantum security readiness"
      className="rounded-2xl bg-white border border-[#151615]/8 shadow-[0_10px_30px_-24px_rgba(21,22,21,0.16)] overflow-hidden"
    >
      {/* Top Bar: Environment + Locked Summary + Immutable Contract */}
      <div className="px-5 py-3.5 bg-[#FAF9F5]/80 border-b border-[#151615]/6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full ${
              isSandbox
                ? "bg-[#FA7F62]"
                : isWrongChain
                  ? "bg-[#D97706]"
                  : walletAddress
                    ? "bg-[#16A34A]"
                    : "bg-[#C3C4C1]"
            }`}
          />
          <span className="text-xs font-semibold text-[#151615]">
            {isSandbox ? "Interactive Sandbox" : "QoreChain Diana Testnet (9800)"}
          </span>
          <span className="hidden sm:inline text-xs text-[#696C64]">
            {isSandbox
              ? "· Real client-side FIPS-204 ML-DSA-87"
              : "· Live EVM precompiles 0x…0a01 & 0x…0a02"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFECE4]/80 text-[#151615]">
            <span className="font-mono font-semibold tabular-nums">
              {formatQorAmount(totalActiveWei, 2)} QOR
            </span>
            <span className="text-[#696C64]">
              locked · {activeVaultCount}/{totalVaultCount} active
            </span>
          </div>

          <a
            href={addressExplorerUrl(DEPLOYED_DIANA_CONTRACT_ADDRESS)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#696C64] hover:text-[#151615] transition-colors"
            title={`Immutable BrankassVault contract: ${DEPLOYED_DIANA_CONTRACT_ADDRESS}`}
          >
            <span>Contract {shortenAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS, 6, 4)}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* 3 Structured Security Status Cells */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#151615]/6">
        {/* Cell 1: Active Account */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#696C64]">
              <Wallet className="w-3.5 h-3.5 text-[#2C3426]" />
              <span>Account · Coin-60</span>
            </span>
            {isWrongChain && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-semibold">
                <AlertTriangle className="w-3 h-3" />
                Wrong chain
              </span>
            )}
          </div>

          {isSandbox ? (
            <div>
              <p className="font-mono text-sm font-semibold text-[#151615]">
                {shortenAddress(SANDBOX_OWNER, 8, 6)}
              </p>
              <p className="mt-0.5 text-xs text-[#696C64]">
                Local demo owner · instant state reset
              </p>
            </div>
          ) : walletAddress ? (
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono text-sm font-semibold text-[#151615]">
                  {shortenAddress(walletAddress, 8, 6)}
                </p>
                {balanceWei !== null && (
                  <span className="font-mono text-xs font-medium text-[#2C3426] tabular-nums">
                    {formatQorAmount(balanceWei, 3)} QOR
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#696C64]">
                  {walletName ?? "QoreX Wallet"}
                </span>
                {isWrongChain && (
                  <button
                    type="button"
                    onClick={onSwitchNetwork}
                    className="text-xs font-semibold text-[#E5714D] hover:underline cursor-pointer"
                  >
                    Switch to 9800
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#696C64]">Connect QoreX to create live vaults.</p>
              <button
                type="button"
                onClick={onConnectWallet}
                className="px-3 py-1.5 rounded-full bg-[#151615] text-[#FAF9F5] text-xs font-semibold hover:bg-[#2C3426] transition-colors cursor-pointer whitespace-nowrap"
              >
                Connect
              </button>
            </div>
          )}
        </div>

        {/* Cell 2: ML-DSA-87 Key (0x...0a02) */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#696C64]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2C3426]" />
              <span>ML-DSA-87 · 0x…0a02</span>
            </span>
            <span className="font-mono text-[10px] text-[#696C64]">FIPS-204</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            {pqcPopProven ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF2E9] text-[#15803D] text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Registered · PoP Proven
              </span>
            ) : pqcRegistered ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Registered · PoP Pending
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFECE4] text-[#696C64] text-xs font-medium">
                {walletAddress ? "Not registered on-chain" : "Awaiting wallet"}
              </span>
            )}

            {(isSandbox || (walletAddress && qorexNativeDetected)) && (
              <button
                type="button"
                onClick={onHybridCheckIn}
                disabled={isSigningHybrid}
                className="text-[11px] font-semibold text-[#2C3426] hover:text-[#E5714D] underline underline-offset-2 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {isSigningHybrid ? "Signing…" : "Verify hybrid sig"}
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#696C64] truncate">
            {lastHybridTxHash
              ? `Latest proof: ${shortenAddress(lastHybridTxHash, 10, 6)}`
              : "Algorithm 1 (Dilithium-5) · verified on createVault()"}
          </p>
        </div>

        {/* Cell 3: EVM Auth Window */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#696C64]">
              <Clock className="w-3.5 h-3.5 text-[#2C3426]" />
              <span>EVM Auth Window</span>
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                evmOpen
                  ? "bg-[#EFF2E9] text-[#15803D]"
                  : "bg-[#EFECE4] text-[#696C64]"
              }`}
            >
              {isSandbox ? "Open (Simulated)" : evmOpen ? "Open" : "Closed"}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-[#EFECE4] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  evmOpen ? "bg-[#2C3426]" : "bg-[#C3C4C1]"
                }`}
                style={{ width: `${windowFillPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] text-[#696C64] tabular-nums truncate">
                {isSandbox
                  ? "3,600 blks · 25 txs · 50 QOR cap"
                  : evmWindow?.live
                    ? `${evmWindow.remainingBlocks.toString()} blks · ${evmWindow.remainingTxs.toString()} txs left`
                    : "Required before live transactions"}
              </p>
              <button
                type="button"
                onClick={() => setGuideToggle(!showWindowGuide)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2C3426] hover:text-[#E5714D] cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3 h-3" />
                <span>{showWindowGuide ? "Hide guide" : "How to open"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable QoreX EVM Auth Window Guide (auto-opens when Closed in Live Diana) */}
      {showWindowGuide && (
        <div className="px-5 py-4 bg-[#FAF9F5] border-t border-[#151615]/8 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#151615]">
                Why EVM Auth Window is required on QoreChain
              </p>
              <p className="mt-0.5 text-xs text-[#696C64] max-w-3xl">
                Standard EVM transactions only use classical{" "}
                <span className="font-mono text-[#151615]">secp256k1</span>. QoreChain keeps EVM
                execution locked by default until you open a temporary{" "}
                <span className="font-medium text-[#151615]">ML-DSA-87 authorized session</span> in
                QoreX with strict block, tx-count, and QOR spending caps.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyContract}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#151615]/10 text-[11px] font-mono text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer shrink-0"
            >
              {copiedContract ? (
                <>
                  <Check className="w-3 h-3 text-[#16A34A]" />
                  <span>Copied contract</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#696C64]" />
                  <span>Copy {shortenAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS, 6, 4)}</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-white border border-[#151615]/8 p-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E5714D]">
                Step 1 · Open QoreX
              </span>
              <p className="mt-1 font-medium text-[#151615]">Go to EVM Auth Window</p>
              <p className="mt-0.5 text-[11px] text-[#696C64]">
                Open the QoreX browser extension on your Coin-60 Diana account and select{" "}
                <span className="font-medium text-[#151615]">EVM Window</span>.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-[#151615]/8 p-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E5714D]">
                Step 2 · Target Contract
              </span>
              <p className="mt-1 font-medium text-[#151615]">Select Any contract (or Brankass)</p>
              <p className="mt-0.5 text-[11px] text-[#696C64]">
                Choose <span className="font-medium text-[#151615]">Any contract</span> for quick
                testing, or paste the BrankassVault address above for strict scoping.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-[#151615]/8 p-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E5714D]">
                Step 3 · Session Caps &amp; Sign
              </span>
              <p className="mt-1 font-medium text-[#151615]">
                Blocks: <span className="font-mono">3600</span> · Txs:{" "}
                <span className="font-mono">25</span> · Cap:{" "}
                <span className="font-mono">50 QOR</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#696C64]">
                Approve the Hybrid signature in QoreX, then click{" "}
                <span className="font-medium text-[#151615]">Refresh</span> above.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sandbox-Only 1-Click Quick Actions Strip (hidden in Live Diana) */}
      {isSandbox && (
        <div className="px-5 py-2.5 bg-[#F8E6DD]/40 border-t border-[#FA7F62]/15 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#2C3426]">
            Quick sandbox scenarios:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onScenarioHeartbeat}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#151615]/10 text-[11px] font-medium text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer"
            >
              <HeartPulse className="w-3 h-3 text-[#16A34A]" />
              <span>Heartbeat Check-In</span>
            </button>
            <button
              type="button"
              onClick={onScenarioClaim}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#151615]/10 text-[11px] font-medium text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3 h-3 text-[#2C3426]" />
              <span>Beneficiary Claim</span>
            </button>
            <button
              type="button"
              onClick={onScenarioVetoDrill}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#151615]/10 text-[11px] font-medium text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3 h-3 text-[#E5714D]" />
              <span>Q-Day Veto Drill</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
