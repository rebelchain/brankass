"use client";

import { useState } from "react";
import type { EvmWindow } from "@qorechain/evm";
import type { Address } from "viem";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  Layers,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ArcGauge from "@/components/ui/ArcGauge";
import {
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  DIANA_CHAIN_ID,
  addressExplorerUrl,
  formatQorFromUqor,
  formatQorFromWei,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import type { AccountPqcStatus } from "@/lib/qorechain/network";
import { SANDBOX_OWNER } from "@/lib/sandbox";

interface QuantumReadinessPanelProps {
  mode: "sandbox" | "live";
  activeTab: "vaults" | "create" | "veto";
  totalActiveWei: bigint;
  activeVaultCount: number;
  totalVaultCount: number;
  walletAddress: Address | null;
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
  activeTab,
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
  onNavigateTab,
  onSwitchNetwork,
  onHybridCheckIn,
  onConnectWallet,
  onScenarioHeartbeat,
  onScenarioClaim,
  onScenarioVetoDrill,
}: QuantumReadinessPanelProps) {
  const [gaugeTab, setGaugeTab] = useState<"shield" | "window">("shield");

  const wrongChain =
    mode === "live" && walletAddress && chainId !== null && chainId !== DIANA_CHAIN_ID;

  // Compute PQC Shield readiness score (3 layers: Coin-60 Account + 0x0a02 Key + Contract)
  const layersReady =
    mode === "sandbox"
      ? 3
      : (walletAddress && !wrongChain ? 1 : 0) +
        (pqcStatus?.registered ? 1 : 0) +
        1; // Canonical contract is live on Diana
  const shieldPercent = Math.round((layersReady / 3) * 100);

  // Compute EVM Authorisation Window gauge percentage
  const windowPercent =
    mode === "sandbox"
      ? 100
      : evmWindow?.live
        ? Math.max(12, Math.min(100, Math.round((Number(evmWindow.remainingBlocks) / 3600) * 100)))
        : 0;

  return (
    <section
      aria-label="Vault overview and quantum security console"
      className="rounded-3xl bg-[#EFECE4] p-3.5 sm:p-5 border border-[#151615]/6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
        {/* CARD 1: Dark Forest Vault Portfolio & Tactile Quick Actions */}
        <div className="lg:col-span-4 rounded-2xl bg-[#2C3426] text-[#FAF9F5] p-5 flex flex-col justify-between shadow-[0_14px_34px_rgba(21,22,21,0.14)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#EFF2E9]/65">
                {mode === "sandbox" ? "Sandbox Portfolio" : "Diana Portfolio"}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  mode === "sandbox"
                    ? "bg-[#86EFAC]/15 text-[#86EFAC]"
                    : walletAddress
                      ? "bg-[#FA7F62]/20 text-[#FA7F62]"
                      : "bg-white/10 text-[#EFF2E9]/75"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    mode === "sandbox"
                      ? "bg-[#86EFAC]"
                      : walletAddress
                        ? "bg-[#FA7F62]"
                        : "bg-[#EFF2E9]/50"
                  }`}
                />
                {mode === "sandbox"
                  ? "Simulated · Local PQC"
                  : walletAddress
                    ? shortenAddress(walletAddress, 4, 4)
                    : "Not connected"}
              </span>
            </div>

            <div className="mt-3 font-mono text-[32px] sm:text-[36px] font-semibold leading-none tracking-tight tabular-nums">
              {formatQorFromWei(totalActiveWei)}{" "}
              <span className="text-lg font-normal text-[#EFF2E9]/70">QOR</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#EFF2E9]/75">
              <span>
                {activeVaultCount} active · {totalVaultCount} total vaults
              </span>
              {mode === "live" && walletAddress && balanceWei !== null ? (
                <span className="font-mono text-[11.5px] text-[#86EFAC]">
                  Wallet: {formatQorFromWei(balanceWei)} QOR
                </span>
              ) : (
                <span className="font-mono text-[11.5px] text-[#EFF2E9]/60">
                  {shortenAddress(SANDBOX_OWNER, 6, 4)}
                </span>
              )}
            </div>
          </div>

          {/* 3 Tactile Action Tiles (Bicara-inspired) */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab("create")}
              className={`rounded-xl p-3 text-left transition-all cursor-pointer border ${
                activeTab === "create"
                  ? "bg-[#FA7F62] text-[#151615] border-[#FA7F62]"
                  : "bg-white/7 text-[#FAF9F5] border-white/10 hover:bg-white/12"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  activeTab === "create"
                    ? "bg-[#151615]/15 text-[#151615]"
                    : "bg-[#FA7F62]/20 text-[#FA7F62]"
                }`}
              >
                <Plus className="w-4 h-4" />
              </div>
              <div className="mt-2 text-xs font-semibold leading-tight">New Vault</div>
              <div
                className={`mt-0.5 text-[10px] font-mono ${
                  activeTab === "create" ? "text-[#151615]/75" : "text-[#EFF2E9]/60"
                }`}
              >
                0x…0a02
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab("vaults")}
              className={`rounded-xl p-3 text-left transition-all cursor-pointer border ${
                activeTab === "vaults"
                  ? "bg-[#FAF9F5] text-[#151615] border-[#FAF9F5]"
                  : "bg-white/7 text-[#FAF9F5] border-white/10 hover:bg-white/12"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  activeTab === "vaults"
                    ? "bg-[#2C3426] text-[#FAF9F5]"
                    : "bg-[#86EFAC]/20 text-[#86EFAC]"
                }`}
              >
                <Layers className="w-4 h-4" />
              </div>
              <div className="mt-2 text-xs font-semibold leading-tight">Vaults</div>
              <div
                className={`mt-0.5 text-[10px] font-mono ${
                  activeTab === "vaults" ? "text-[#696C64]" : "text-[#EFF2E9]/60"
                }`}
              >
                Heartbeat
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab("veto")}
              className={`rounded-xl p-3 text-left transition-all cursor-pointer border ${
                activeTab === "veto"
                  ? "bg-[#FA7F62] text-[#151615] border-[#FA7F62]"
                  : "bg-white/7 text-[#FAF9F5] border-white/10 hover:bg-white/12"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  activeTab === "veto"
                    ? "bg-[#151615]/15 text-[#151615]"
                    : "bg-[#F8E6DD]/20 text-[#F8E6DD]"
                }`}
              >
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="mt-2 text-xs font-semibold leading-tight">Veto Drill</div>
              <div
                className={`mt-0.5 text-[10px] font-mono ${
                  activeTab === "veto" ? "text-[#151615]/75" : "text-[#EFF2E9]/60"
                }`}
              >
                0x…0a01
              </div>
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-[#EFF2E9]/65">
            <span>Contract (Immutable)</span>
            <a
              href={addressExplorerUrl(DEPLOYED_DIANA_CONTRACT_ADDRESS)}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[#FAF9F5] hover:text-[#FA7F62] inline-flex items-center gap-1 transition-colors"
            >
              <span>{shortenAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS, 6, 4)}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* CARD 2: 180° SVG Arc Gauge — PQC Shield & EVM Auth Window */}
        <div className="lg:col-span-4 rounded-2xl bg-white p-5 flex flex-col justify-between border border-[#151615]/6">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#E5714D]">
                {gaugeTab === "shield" ? "Quantum Readiness" : "EVM Auth Window"}
              </span>
              <span className="font-mono text-[11px] text-[#696C64]">
                {gaugeTab === "shield" ? "0x…0a02 · FIPS-204" : "Hybrid Session"}
              </span>
            </div>

            {gaugeTab === "shield" ? (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#696C64]">
                  {mode === "sandbox"
                    ? "ML-DSA-87 · PoP Proven"
                    : !walletAddress
                      ? "Connect QoreX to inspect"
                      : pqcStatus?.registered
                        ? `ML-DSA-87 · ${pqcStatus.possessionProven ? "PoP Proven" : "Registered"}`
                        : "ML-DSA-87 not registered"}
                </span>

                {mode === "live" && walletAddress && qorexNativeDetected && (
                  <button
                    type="button"
                    onClick={onHybridCheckIn}
                    disabled={isSigningHybrid}
                    title="Broadcast a 1 uqor Cosmos MsgSend co-signed with secp256k1 + ML-DSA-87"
                    className="text-[11px] font-semibold text-[#2C3426] underline underline-offset-2 hover:text-[#FA7F62] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {isSigningHybrid ? "Signing…" : "Verify Hybrid Sig"}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-1.5 text-xs text-[#696C64] truncate">
                {mode === "sandbox"
                  ? "Simulated · 3,600 blks · 25 txs · 50 QOR"
                  : evmWindow?.live
                    ? `${evmWindow.remainingBlocks.toString()} blks · ${evmWindow.remainingTxs.toString()} txs · ${formatQorFromUqor(evmWindow.remainingValue)} QOR`
                    : "Open in QoreX → Any contract"}
              </div>
            )}
          </div>

          <div className="my-1.5">
            {gaugeTab === "shield" ? (
              <ArcGauge
                percent={shieldPercent}
                centerLabel={`${layersReady}/3`}
                subLabel="Layers armed"
                color="#FA7F62"
                minLabel="Coin-60"
                maxLabel="0x0a02 PoP"
              />
            ) : (
              <ArcGauge
                percent={windowPercent}
                centerLabel={
                  mode === "sandbox" || evmWindow?.live ? "OPEN" : "CLOSED"
                }
                subLabel={
                  mode === "sandbox"
                    ? "Simulated session"
                    : evmWindow?.live
                      ? `${evmWindow.remainingTxs.toString()} txs remaining`
                      : "Open inside QoreX"
                }
                color="#2C3426"
                minLabel="0 blks"
                maxLabel="17,280 max"
              />
            )}
          </div>

          <div className="space-y-2">
            {lastHybridTxHash && mode === "live" && gaugeTab === "shield" && (
              <div className="flex items-center justify-between text-[11px] px-2.5 py-1 rounded-lg bg-[#EFF2E9] text-[#2C3426]">
                <span className="font-medium truncate">Hybrid sig verified</span>
                <a
                  href={txExplorerUrl(lastHybridTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono font-semibold inline-flex items-center gap-1 hover:text-[#FA7F62] shrink-0"
                >
                  <span>{shortenAddress(lastHybridTxHash, 6, 4)}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            <div className="bg-[#FAF9F5] border border-[#151615]/8 rounded-full p-1 flex text-xs font-medium">
              <button
                type="button"
                onClick={() => setGaugeTab("shield")}
                className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                  gaugeTab === "shield"
                    ? "bg-white text-[#151615] shadow-xs font-semibold"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                PQC Shield
              </button>
              <button
                type="button"
                onClick={() => setGaugeTab("window")}
                className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                  gaugeTab === "window"
                    ? "bg-white text-[#151615] shadow-xs font-semibold"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                EVM Window
              </button>
            </div>
          </div>
        </div>

        {/* CARD 3: Guided Quick Demo Scenarios (Sandbox) / Step-by-Step Readiness (Live) */}
        <div className="lg:col-span-4 rounded-2xl bg-white p-5 flex flex-col justify-between border border-[#151615]/6">
          {mode === "sandbox" ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#151615] inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FA7F62]" />
                    <span>Quick Demo Scenarios</span>
                  </h2>
                  <span className="text-[11px] font-mono text-[#696C64]">1-Click</span>
                </div>
                <p className="mt-0.5 text-xs text-[#696C64]">
                  Run real client-side FIPS-204 cryptography instantly.
                </p>
              </div>

              <div className="mt-3 divide-y divide-[#151615]/8">
                <button
                  type="button"
                  onClick={onScenarioHeartbeat}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#151615] group-hover:text-[#E5714D] transition-colors flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      <span>Heartbeat Check-In</span>
                    </div>
                    <div className="text-[11px] text-[#696C64] truncate">
                      Reset Dead Man&apos;s Switch timer before unlock
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-[#EFF2E9] text-[#151615] flex items-center justify-center group-hover:bg-[#FA7F62] transition-colors shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onScenarioClaim}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#151615] group-hover:text-[#E5714D] transition-colors flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2C3426] shrink-0" />
                      <span>Beneficiary Maturity Claim</span>
                    </div>
                    <div className="text-[11px] text-[#696C64] truncate">
                      Claim unlocked QOR from an expired vault
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-[#EFF2E9] text-[#151615] flex items-center justify-center group-hover:bg-[#FA7F62] transition-colors shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onScenarioVetoDrill}
                  className="w-full pt-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#151615] group-hover:text-[#E5714D] transition-colors flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#FA7F62] shrink-0" />
                      <span>Q-Day ML-DSA-87 Rescue Drill</span>
                    </div>
                    <div className="text-[11px] text-[#696C64] truncate">
                      Preload 2,592B keyfile &amp; test 4,627B veto
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-[#EFF2E9] text-[#151615] flex items-center justify-center group-hover:bg-[#FA7F62] transition-colors shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#151615] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#2C3426]" />
                    <span>Diana Testnet Checklist</span>
                  </h2>
                  <span className="text-[11px] font-mono text-[#696C64]">Chain 9800</span>
                </div>
                <p className="mt-0.5 text-xs text-[#696C64]">
                  Three requirements for live QoreChain EVM writes.
                </p>
              </div>

              <div className="mt-3 space-y-2.5">
                {/* Step 1: Wallet & Chain */}
                <div className="p-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/8 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {walletAddress && !wrongChain ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151615] truncate">
                        1. Coin-60 EVM Account
                      </div>
                      <div className="text-[11px] text-[#696C64] font-mono truncate">
                        {walletAddress
                          ? `${shortenAddress(walletAddress, 6, 4)} · ${walletName ?? "Wallet"}`
                          : "QoreX Ethereum (Coin 60)"}
                      </div>
                    </div>
                  </div>
                  {!walletAddress ? (
                    <button
                      type="button"
                      onClick={onConnectWallet}
                      className="px-3 py-1 rounded-full bg-[#FA7F62] text-[#151615] text-[11px] font-semibold hover:bg-[#f57456] cursor-pointer shrink-0"
                    >
                      Connect
                    </button>
                  ) : wrongChain ? (
                    <button
                      type="button"
                      onClick={onSwitchNetwork}
                      className="px-3 py-1 rounded-full bg-[#FA7F62] text-[#151615] text-[11px] font-semibold hover:bg-[#f57456] cursor-pointer shrink-0"
                    >
                      Switch 9800
                    </button>
                  ) : null}
                </div>

                {/* Step 2: 0x0a02 Key */}
                <div className="p-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/8 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {pqcStatus?.registered ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151615]">
                        2. ML-DSA-87 Key (0x…0a02)
                      </div>
                      <div className="text-[11px] text-[#696C64] truncate">
                        {!walletAddress
                          ? "Awaiting wallet connection"
                          : pqcStatus?.registered
                            ? `Registered · ${pqcStatus.possessionProven ? "PoP Proven" : "Standard"}`
                            : "Register PQC key inside QoreX"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 3: EVM Window */}
                <div className="p-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/8 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {evmWindow?.live ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151615]">
                        3. EVM Auth Window
                      </div>
                      <div className="text-[11px] text-[#696C64] truncate">
                        {evmWindow?.live
                          ? `Active · ${evmWindow.remainingBlocks.toString()} blks left`
                          : "Open in QoreX → Any contract"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
