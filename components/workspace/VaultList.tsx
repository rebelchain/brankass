"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FastForward,
  HeartPulse,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import {
  formatCountdown,
  formatQorFromWei,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import { type VaultRecord, getVaultDeadline } from "@/lib/sandbox";

const ZERO_BYTES32 =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

interface VaultListProps {
  mode: "sandbox" | "live";
  vaults: VaultRecord[];
  activeAddress: Address | null;
  busyVaultId: bigint | null;
  isLoading: boolean;
  onHeartbeat: (vaultId: bigint) => Promise<void>;
  onClaim: (vaultId: bigint) => Promise<void>;
  onCancel: (vaultId: bigint) => Promise<void>;
  onFastForward?: (vaultId: bigint) => void;
  onSelectForVeto: (vaultId: bigint) => void;
  onNavigateCreate: () => void;
}

type FilterKind = "ALL" | "ACTIVE" | "OWNED" | "BENEFICIARY";

export default function VaultList({
  mode,
  vaults,
  activeAddress,
  busyVaultId,
  isLoading,
  onHeartbeat,
  onClaim,
  onCancel,
  onFastForward,
  onSelectForVeto,
  onNavigateCreate,
}: VaultListProps) {
  const [filter, setFilter] = useState<FilterKind>("ALL");
  const [query, setQuery] = useState("");
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const lowerActive = activeAddress?.toLowerCase() ?? "";

  const filtered = vaults.filter((v) => {
    if (filter === "ACTIVE" && v.status !== "ACTIVE") return false;
    if (filter === "OWNED" && lowerActive && v.owner.toLowerCase() !== lowerActive) {
      return false;
    }
    if (
      filter === "BENEFICIARY" &&
      lowerActive &&
      v.beneficiary.toLowerCase() !== lowerActive
    ) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${v.id.toString()} ${v.label ?? ""} ${v.owner} ${v.beneficiary} ${v.mode} ${v.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalActiveWei = vaults
    .filter((v) => v.status === "ACTIVE")
    .reduce((acc, v) => acc + v.amount, BigInt(0));

  return (
    <div className="space-y-6">
      {/* Compact Summary + Filter Bar */}
      <div className="rounded-2xl bg-white border border-[#151615]/10 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <div>
            <span className="text-xs text-[#696C64] block">Total locked (Active)</span>
            <span className="font-mono text-2xl font-semibold text-[#151615] tabular-nums">
              {formatQorFromWei(totalActiveWei)} QOR
            </span>
          </div>
          <div className="text-xs text-[#696C64]">
            <span>{vaults.filter((v) => v.status === "ACTIVE").length} active</span>
            <span aria-hidden="true" className="mx-1.5 text-[#C3C4C1]">
              ·
            </span>
            <span>{vaults.length} total vaults</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Segmented Filter Controls */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFF2E9]">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "ACTIVE", label: "Active" },
                { id: "OWNED", label: "Owned" },
                { id: "BENEFICIARY", label: "Beneficiary" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === item.id
                    ? "bg-white text-[#151615] shadow-xs"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#696C64] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID or 0x…"
              className="w-full sm:w-48 pl-8 pr-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 text-xs text-[#151615] placeholder:text-[#C3C4C1]"
            />
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 rounded-2xl bg-white border border-[#151615]/8 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#151615]/10 p-10 text-center">
          <p className="text-base font-medium text-[#151615]">No vaults match this view</p>
          <p className="mt-1.5 text-sm text-[#696C64] max-w-md mx-auto">
            {vaults.length === 0
              ? "Create your first quantum-guarded Time-Lock or Dead Man's Switch vault to see live countdowns and on-chain PQC status."
              : "Adjust your filter or search query to inspect other vaults."}
          </p>
          <button
            type="button"
            onClick={onNavigateCreate}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] transition-colors cursor-pointer"
          >
            <span>Create first vault</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((vault) => {
            const deadline = getVaultDeadline(vault);
            const secondsLeft = Math.max(0, deadline - nowSec);
            const isMature = secondsLeft === 0;
            const isOwner = Boolean(lowerActive && vault.owner.toLowerCase() === lowerActive);
            const isBeneficiary = Boolean(
              lowerActive && vault.beneficiary.toLowerCase() === lowerActive,
            );
            const hasVetoKey = vault.vetoPubkeyHash !== ZERO_BYTES32;
            const isBusy = busyVaultId === vault.id;

            const statusColor =
              vault.status === "ACTIVE"
                ? isMature
                  ? "text-[#D97706]"
                  : "text-[#16A34A]"
                : vault.status === "VETOED"
                  ? "text-[#DC2626]"
                  : "text-[#696C64]";

            const statusLabel =
              vault.status === "ACTIVE"
                ? isMature
                  ? "Claimable now"
                  : "Active & locked"
                : vault.status === "CLAIMED"
                  ? "Claimed"
                  : vault.status === "CANCELLED"
                    ? "Cancelled by owner"
                    : "Rescued via ML-DSA-87 Veto";

            return (
              <article
                key={vault.id.toString()}
                className="rounded-2xl bg-white border border-[#151615]/10 p-5 sm:p-6"
              >
                {/* Top Line: Title + Quiet Unboxed Metadata + Amount */}
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-4 border-b border-[#151615]/8">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#696C64]">
                      <span className="font-mono text-[#151615] font-semibold">
                        Vault #{vault.id.toString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {vault.mode === "DEADMAN" ? "Dead Man's Switch" : "Time-Lock"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${statusColor}`}>{statusLabel}</span>
                      {vault.ownerPossessionProven && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>PoP Verified</span>
                        </>
                      )}
                      {hasVetoKey && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#2C3426] font-medium">
                            ML-DSA-87 Veto Armed
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold text-[#151615] tracking-tight">
                      {vault.label ||
                        (vault.mode === "DEADMAN"
                          ? "Quantum Inheritance Switch"
                          : "Quantum Time-Lock Vault")}
                    </h3>
                  </div>

                  <div className="md:text-right shrink-0">
                    <div className="font-mono text-2xl font-semibold text-[#151615] tabular-nums">
                      {formatQorFromWei(vault.amount)} QOR
                    </div>
                    {vault.status === "ACTIVE" && (
                      <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-[#696C64] tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {isMature
                            ? "Deadline reached"
                            : `${formatCountdown(secondsLeft)} remaining`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Grid */}
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-[#696C64] block">Owner</span>
                    <span className="mt-0.5 font-mono text-[#151615] block">
                      {shortenAddress(vault.owner, 8, 6)} {isOwner ? "(You)" : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#696C64] block">Beneficiary</span>
                    <span className="mt-0.5 font-mono text-[#151615] block">
                      {shortenAddress(vault.beneficiary, 8, 6)}{" "}
                      {isBeneficiary ? "(You)" : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#696C64] block">
                      {hasVetoKey ? "Veto pubkey commitment" : "Recovery note hash"}
                    </span>
                    <span className="mt-0.5 font-mono text-[#151615] block truncate">
                      {hasVetoKey
                        ? shortenAddress(vault.vetoPubkeyHash, 10, 8)
                        : vault.noteHash !== ZERO_BYTES32
                          ? shortenAddress(vault.noteHash, 10, 8)
                          : "None"}
                    </span>
                  </div>
                </div>

                {/* Working Actions Footer */}
                <div className="mt-5 pt-4 border-t border-[#151615]/8 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {vault.status === "ACTIVE" &&
                      vault.mode === "DEADMAN" &&
                      !isMature &&
                      (isOwner || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onHeartbeat(vault.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2C3426] text-[#FAF9F5] text-xs font-medium hover:bg-[#1f261b] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <HeartPulse className="w-3.5 h-3.5" />
                          <span>{isBusy ? "Checking in…" : "Check in (Heartbeat)"}</span>
                        </button>
                      )}

                    {vault.status === "ACTIVE" &&
                      isMature &&
                      (isBeneficiary || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onClaim(vault.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? "Claiming…" : "Claim funds"}</span>
                        </button>
                      )}

                    {vault.status === "ACTIVE" &&
                      !isMature &&
                      (isOwner || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onCancel(vault.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF2E9] text-[#151615] text-xs font-medium hover:bg-[#e3e8db] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel &amp; refund</span>
                        </button>
                      )}

                    {vault.status === "ACTIVE" && hasVetoKey && (
                      <button
                        type="button"
                        onClick={() => onSelectForVeto(vault.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5714D]/40 text-[#E5714D] text-xs font-medium hover:bg-[#F8E6DD]/50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Emergency Veto</span>
                      </button>
                    )}

                    {mode === "sandbox" &&
                      vault.status === "ACTIVE" &&
                      !isMature &&
                      onFastForward && (
                        <button
                          type="button"
                          onClick={() => onFastForward(vault.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#696C64] hover:text-[#151615] hover:bg-[#EFF2E9] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>Expire timer (Demo)</span>
                        </button>
                      )}
                  </div>

                  {vault.txHash && mode === "live" && (
                    <a
                      href={txExplorerUrl(vault.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#696C64] hover:text-[#151615] transition-colors whitespace-nowrap"
                    >
                      <span className="font-mono">{shortenAddress(vault.txHash, 8, 6)}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
