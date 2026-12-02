"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FastForward,
  HeartPulse,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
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
      const hay =
        `${v.id.toString()} ${v.label ?? ""} ${v.owner} ${v.beneficiary} ${v.mode} ${v.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Compact Filter + Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFECE4] border border-[#151615]/6 self-start">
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
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                filter === item.id
                  ? "bg-white text-[#151615] shadow-xs font-semibold"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#696C64] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID or 0x…"
              className="w-full sm:w-52 pl-9 pr-3.5 py-2 rounded-full bg-white border border-[#151615]/10 text-xs text-[#151615] placeholder:text-[#C3C4C1]"
            />
          </div>

          <button
            type="button"
            onClick={onNavigateCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New vault</span>
          </button>
        </div>
      </div>

      {/* Loading / Empty / 2-Column Vault Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-56 rounded-2xl bg-white border border-[#151615]/8 animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#151615]/8 p-10 text-center">
          <p className="text-base font-semibold text-[#151615]">No vaults match this filter</p>
          <p className="mt-1 text-xs sm:text-sm text-[#696C64] max-w-md mx-auto">
            {vaults.length === 0
              ? "Open your first quantum-guarded vault to track live countdowns and ML-DSA-87 veto readiness."
              : "Switch filter tabs or clear the search box to inspect other vaults."}
          </p>
          <button
            type="button"
            onClick={onNavigateCreate}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2C3426] text-[#FAF9F5] text-xs font-semibold hover:bg-[#1f261b] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#FA7F62]" />
            <span>Create a vault</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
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

            const totalSpan =
              vault.mode === "DEADMAN"
                ? Math.max(1, vault.heartbeatInterval)
                : Math.max(1, vault.unlockTime - vault.createdAt);
            const remainingPct =
              vault.status !== "ACTIVE"
                ? 0
                : isMature
                  ? 100
                  : Math.max(6, Math.min(100, Math.round((secondsLeft / totalSpan) * 100)));

            const statusBadge =
              vault.status === "ACTIVE"
                ? isMature
                  ? {
                      text: "Claimable now",
                      cls: "bg-[#F8E6DD] text-[#E5714D]",
                    }
                  : {
                      text: "Active & locked",
                      cls: "bg-[#EFF2E9] text-[#16A34A]",
                    }
                : vault.status === "CLAIMED"
                  ? {
                      text: "Claimed",
                      cls: "bg-[#EFECE4] text-[#696C64]",
                    }
                  : vault.status === "CANCELLED"
                    ? {
                        text: "Refunded",
                        cls: "bg-[#EFECE4] text-[#696C64]",
                      }
                    : {
                        text: "ML-DSA-87 Vetoed",
                        cls: "bg-[#2C3426] text-[#FA7F62]",
                      };

            return (
              <article
                key={vault.id.toString()}
                className="rounded-2xl bg-white border border-[#151615]/8 p-5 flex flex-col justify-between shadow-[0_6px_22px_rgba(21,22,21,0.035)] hover:border-[#151615]/16 transition-colors"
              >
                <div>
                  {/* Card Top: Vault # + Status Pill + Amount */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-[#151615]">
                          #{vault.id.toString()}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.text}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF9F5] border border-[#151615]/8 text-[11px] text-[#696C64]">
                          {vault.mode === "DEADMAN" ? (
                            <HeartPulse className="w-3 h-3 text-[#FA7F62]" />
                          ) : (
                            <Lock className="w-3 h-3 text-[#2C3426]" />
                          )}
                          <span>
                            {vault.mode === "DEADMAN" ? "Dead Man's Switch" : "Time-Lock"}
                          </span>
                        </span>
                      </div>

                      <h3 className="text-base sm:text-[17px] font-semibold text-[#151615] tracking-tight truncate">
                        {vault.label ||
                          (vault.mode === "DEADMAN"
                            ? "Quantum Inheritance Switch"
                            : "Quantum Time-Lock Vault")}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-xl sm:text-2xl font-semibold text-[#151615] tabular-nums">
                        {formatQorFromWei(vault.amount)}{" "}
                        <span className="text-xs font-normal text-[#696C64]">QOR</span>
                      </div>
                    </div>
                  </div>

                  {/* Visual Countdown Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-[#696C64] mb-1.5">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3" />
                        <span>
                          {vault.status !== "ACTIVE"
                            ? "Settled"
                            : isMature
                              ? "Maturity reached"
                              : vault.mode === "DEADMAN"
                                ? "Check-in window"
                                : "Lock countdown"}
                        </span>
                      </span>
                      <span
                        suppressHydrationWarning
                        className="font-mono font-semibold text-[#151615] tabular-nums"
                      >
                        {vault.status !== "ACTIVE"
                          ? vault.status
                          : isMature
                            ? "Ready to claim"
                            : formatCountdown(secondsLeft)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        suppressHydrationWarning
                        className={`h-full rounded-full transition-all duration-500 ${
                          vault.status !== "ACTIVE"
                            ? "bg-[#C3C4C1]"
                            : isMature
                              ? "bg-[#FA7F62]"
                              : "bg-[#2C3426]"
                        }`}
                        style={{ width: `${remainingPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Visual Custody Flow Strip (Owner -> Beneficiary + PQC Shields) */}
                  <div className="mt-4 p-3 rounded-xl bg-[#FAF9F5] border border-[#151615]/6 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-mono text-[11.5px] text-[#151615]">
                      <span title={vault.owner}>
                        {shortenAddress(vault.owner, 4, 4)}
                        {isOwner ? " (You)" : ""}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#FA7F62] shrink-0" />
                      <span title={vault.beneficiary}>
                        {shortenAddress(vault.beneficiary, 4, 4)}
                        {isBeneficiary ? " (Heir)" : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {vault.ownerPossessionProven && (
                        <span
                          title="Created with verified 0x…0a02 Proof of Possession"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF2E9] text-[#2C3426] text-[10.5px] font-semibold"
                        >
                          <ShieldCheck className="w-3 h-3 text-[#16A34A]" />
                          <span>PoP</span>
                        </span>
                      )}
                      {hasVetoKey && (
                        <span
                          title={`ML-DSA-87 Veto Hash: ${vault.vetoPubkeyHash}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2C3426] text-[#FAF9F5] text-[10.5px] font-mono"
                        >
                          <span>0x0a01 Armed</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Pills Footer */}
                <div className="mt-4 pt-3.5 border-t border-[#151615]/8 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {vault.status === "ACTIVE" &&
                      vault.mode === "DEADMAN" &&
                      !isMature &&
                      (isOwner || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onHeartbeat(vault.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2C3426] text-[#FAF9F5] text-xs font-medium hover:bg-[#1f261b] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <HeartPulse className="w-3.5 h-3.5 text-[#86EFAC]" />
                          <span>{isBusy ? "Checking in…" : "Heartbeat"}</span>
                        </button>
                      )}

                    {vault.status === "ACTIVE" &&
                      isMature &&
                      (isBeneficiary || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onClaim(vault.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FA7F62] text-[#151615] text-xs font-semibold hover:bg-[#f57456] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? "Claiming…" : "Claim QOR"}</span>
                        </button>
                      )}

                    {vault.status === "ACTIVE" && hasVetoKey && (
                      <button
                        type="button"
                        onClick={() => onSelectForVeto(vault.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8E6DD] text-[#151615] text-xs font-medium hover:bg-[#FA7F62] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-[#E5714D]" />
                        <span>Veto</span>
                      </button>
                    )}

                    {vault.status === "ACTIVE" &&
                      !isMature &&
                      (isOwner || mode === "sandbox") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onCancel(vault.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFECE4] text-[#696C64] hover:text-[#151615] text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      )}

                    {mode === "sandbox" &&
                      vault.status === "ACTIVE" &&
                      !isMature &&
                      onFastForward && (
                        <button
                          type="button"
                          onClick={() => onFastForward(vault.id)}
                          title="Fast-forward timer to test beneficiary claim"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium text-[#696C64] hover:text-[#151615] hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FastForward className="w-3 h-3" />
                          <span>Expire</span>
                        </button>
                      )}
                  </div>

                  {vault.txHash && mode === "live" && (
                    <a
                      href={txExplorerUrl(vault.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#696C64] hover:text-[#151615] transition-colors whitespace-nowrap"
                    >
                      <span>{shortenAddress(vault.txHash, 6, 4)}</span>
                      <ExternalLink className="w-3 h-3" />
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
