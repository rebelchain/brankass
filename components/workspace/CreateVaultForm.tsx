"use client";

import { useState } from "react";
import {
  type Address,
  type Hex,
  getAddress,
  isAddress,
  parseEther,
} from "viem";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  KeyRound,
  Lock,
  ShieldCheck,
  Timer,
} from "lucide-react";
import {
  type VetoKeyFile,
  generateVetoKeyFile,
  hashRecoveryNote,
} from "@/lib/qorechain/pqc";
import { shortenAddress } from "@/lib/qorechain/config";
import { SANDBOX_BENEFICIARY, type VaultModeName } from "@/lib/sandbox";

export interface CreateVaultPayload {
  label: string;
  beneficiary: Address;
  amountWei: bigint;
  mode: VaultModeName;
  durationSeconds: number;
  noteHash: Hex;
  vetoPubkeyHash: Hex;
  strictPoP: boolean;
  generatedKeyFile: VetoKeyFile | null;
}

interface CreateVaultFormProps {
  mode: "sandbox" | "live";
  activeAddress: Address | null;
  ownerPossessionProven: boolean;
  isSubmitting: boolean;
  onSubmit: (payload: CreateVaultPayload) => Promise<void>;
}

const DURATION_PRESETS = [
  { label: "60s Demo", seconds: 60, gaugePct: 24 },
  { label: "5 min", seconds: 300, gaugePct: 42 },
  { label: "1 day", seconds: 86400, gaugePct: 62 },
  { label: "30 days", seconds: 86400 * 30, gaugePct: 82 },
  { label: "1 year", seconds: 86400 * 365, gaugePct: 100 },
] as const;

const ZERO_BYTES32: Hex =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export default function CreateVaultForm({
  mode,
  activeAddress,
  ownerPossessionProven,
  isSubmitting,
  onSubmit,
}: CreateVaultFormProps) {
  const [vaultMode, setVaultMode] = useState<VaultModeName>("DEADMAN");
  const [label, setLabel] = useState("Family Post-Quantum Reserve");
  const [beneficiary, setBeneficiary] = useState<string>(
    mode === "sandbox" ? SANDBOX_BENEFICIARY : "",
  );
  const [amountQor, setAmountQor] = useState("0.2");
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [recoveryNote, setRecoveryNote] = useState("");
  const [vetoKey, setVetoKey] = useState<VetoKeyFile | null>(null);
  const [downloadedKey, setDownloadedKey] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const noteDigest = hashRecoveryNote(recoveryNote);
  const hasNote = noteDigest !== ZERO_BYTES32;
  const activePreset =
    DURATION_PRESETS.find((p) => p.seconds === durationSeconds) ?? DURATION_PRESETS[0];

  function handleGenerateVetoKey() {
    const keyFile = generateVetoKeyFile();
    setVetoKey(keyFile);
    setDownloadedKey(false);
  }

  function handleDownloadKeyFile(keyFile: VetoKeyFile) {
    const blob = new Blob([JSON.stringify(keyFile, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `brankass-veto-key-${keyFile.pubkeyKeccakHash.slice(2, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadedKey(true);
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);

    const rawBeneficiary = beneficiary.trim();
    if (!isAddress(rawBeneficiary, { strict: false })) {
      setValidationError("Enter a valid 0x EVM beneficiary address.");
      return;
    }
    const normalizedBeneficiary = getAddress(rawBeneficiary.toLowerCase());

    let amountWei: bigint;
    try {
      amountWei = parseEther(amountQor.trim());
      if (amountWei <= BigInt(0)) {
        setValidationError("Deposit amount must be greater than 0 QOR.");
        return;
      }
    } catch {
      setValidationError("Enter a valid numeric QOR amount.");
      return;
    }

    await onSubmit({
      label: label.trim() || "Brankass Vault",
      beneficiary: normalizedBeneficiary,
      amountWei,
      mode: vaultMode,
      durationSeconds,
      noteHash: noteDigest,
      vetoPubkeyHash: vetoKey ? vetoKey.pubkeyKeccakHash : ZERO_BYTES32,
      strictPoP: ownerPossessionProven,
      generatedKeyFile: vetoKey,
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT: Streamlined Vault Configurator */}
      <form
        onSubmit={handleFormSubmit}
        className="lg:col-span-7 rounded-3xl bg-white border border-[#151615]/8 p-6 sm:p-7 space-y-5 shadow-[0_8px_28px_rgba(21,22,21,0.035)]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#151615]/8">
          <div>
            <h3 className="text-lg font-semibold text-[#151615] tracking-tight">
              Configure quantum vault
            </h3>
            <p className="mt-0.5 text-xs text-[#696C64]">
              Protected on-chain by QoreChain precompiles{" "}
              <span className="font-mono text-[#151615]">0x…0a02</span> &amp;{" "}
              <span className="font-mono text-[#151615]">0x…0a01</span>.
            </p>
          </div>

          {/* Mode Pill Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFECE4] self-start">
            <button
              type="button"
              onClick={() => setVaultMode("DEADMAN")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                vaultMode === "DEADMAN"
                  ? "bg-white text-[#151615] shadow-xs font-semibold"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              <Timer className="w-3.5 h-3.5 text-[#FA7F62]" />
              <span>Dead Man&apos;s Switch</span>
            </button>
            <button
              type="button"
              onClick={() => setVaultMode("TIMELOCK")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                vaultMode === "TIMELOCK"
                  ? "bg-white text-[#151615] shadow-xs font-semibold"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-[#2C3426]" />
              <span>Time-Lock</span>
            </button>
          </div>
        </div>

        {/* Label & Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="vault-label" className="block text-xs font-medium text-[#151615]">
              Vault name
            </label>
            <input
              id="vault-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Family Reserve"
              className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 text-sm text-[#151615] placeholder:text-[#C3C4C1]"
            />
          </div>

          <div>
            <label htmlFor="vault-amount" className="block text-xs font-medium text-[#151615]">
              Amount (QOR)
            </label>
            <input
              id="vault-amount"
              type="text"
              inputMode="decimal"
              value={amountQor}
              onChange={(e) => setAmountQor(e.target.value)}
              placeholder="0.2"
              className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 font-mono text-sm font-semibold text-[#151615] tabular-nums"
            />
          </div>
        </div>

        {/* Beneficiary */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="vault-beneficiary"
              className="block text-xs font-medium text-[#151615]"
            >
              Beneficiary / Heir address (0x…)
            </label>
            <div className="flex items-center gap-2">
              {activeAddress && (
                <button
                  type="button"
                  onClick={() => setBeneficiary(activeAddress)}
                  className="px-2.5 py-0.5 rounded-full bg-[#EFECE4] text-[11px] font-medium text-[#151615] hover:bg-[#FA7F62] transition-colors cursor-pointer"
                >
                  My wallet
                </button>
              )}
              <button
                type="button"
                onClick={() => setBeneficiary(SANDBOX_BENEFICIARY)}
                className="px-2.5 py-0.5 rounded-full bg-[#EFECE4] text-[11px] font-medium text-[#151615] hover:bg-[#FA7F62] transition-colors cursor-pointer"
              >
                Sample heir
              </button>
            </div>
          </div>
          <input
            id="vault-beneficiary"
            type="text"
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
            placeholder="0x…"
            className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 font-mono text-xs sm:text-sm text-[#151615] placeholder:text-[#C3C4C1]"
          />
        </div>

        {/* Clean 5-Pill Duration Selector (Zero raw seconds clutter) */}
        <div>
          <span className="block text-xs font-medium text-[#151615]">
            {vaultMode === "DEADMAN" ? "Heartbeat check-in interval" : "Fixed lock duration"}
          </span>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDurationSeconds(preset.seconds)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center ${
                  durationSeconds === preset.seconds
                    ? "bg-[#2C3426] text-[#FAF9F5] shadow-xs"
                    : "bg-[#FAF9F5] border border-[#151615]/10 text-[#696C64] hover:text-[#151615]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Private Recovery Note */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="vault-note" className="block text-xs font-medium text-[#151615]">
              Private recovery note (optional)
            </label>
            <span className="font-mono text-[10.5px] text-[#696C64]">
              Hashed in-browser via SHAKE-256
            </span>
          </div>
          <input
            id="vault-note"
            type="text"
            value={recoveryNote}
            onChange={(e) => setRecoveryNote(e.target.value)}
            placeholder="e.g. Envelope stored in safe #2 (plaintext never leaves browser)"
            className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 text-sm text-[#151615] placeholder:text-[#C3C4C1]"
          />
        </div>

        {/* Tactile ML-DSA-87 Veto Key Card */}
        <div className="rounded-2xl bg-[#FAF9F5] border border-[#151615]/10 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#151615] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#FA7F62]" />
                <span>ML-DSA-87 Quantum Veto Key</span>
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#696C64]">
                Generates a 2,592B FIPS-204 keypair locally; stores only a 32B{" "}
                <span className="font-mono">keccak256</span> hash on-chain.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGenerateVetoKey}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#151615]/12 text-xs font-semibold text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FA7F62]" />
              <span>{vetoKey ? "Regenerate key" : "Generate key"}</span>
            </button>
          </div>

          {vetoKey && (
            <div className="pt-3 border-t border-[#151615]/8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#16A34A] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>2,592-byte ML-DSA-87 keypair ready</span>
                </div>
                <div className="font-mono text-[11px] text-[#696C64] truncate">
                  Commitment: {shortenAddress(vetoKey.pubkeyKeccakHash, 12, 8)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadKeyFile(vetoKey)}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  downloadedKey
                    ? "bg-[#EFF2E9] text-[#16A34A]"
                    : "bg-[#2C3426] text-[#FAF9F5] hover:bg-[#1f261b]"
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadedKey ? "Keyfile saved" : "Download .json"}</span>
              </button>
            </div>
          )}
        </div>

        {validationError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {validationError}
          </p>
        )}

        <div className="pt-1 flex items-center justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full bg-[#FA7F62] text-[#151615] text-sm font-semibold shadow-[0_10px_24px_rgba(250,127,98,0.26)] hover:bg-[#f57456] disabled:opacity-50 transition-all cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {isSubmitting
                ? "Confirming vault…"
                : mode === "sandbox"
                  ? "Create vault in Sandbox"
                  : "Deploy vault on Diana"}
            </span>
          </button>
        </div>
      </form>

      {/* RIGHT: Live Visual Vault Blueprint Preview (Replaces wall of text) */}
      <aside className="lg:col-span-5 rounded-3xl bg-[#EFECE4] p-4 sm:p-5 border border-[#151615]/6 space-y-4">
        <div className="bg-white rounded-2xl p-5 border border-[#151615]/6">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#E5714D]">Live Vault Blueprint</span>
            <span className="font-mono text-[11px] text-[#696C64]">
              {vaultMode === "DEADMAN" ? "DEADMAN" : "TIMELOCK"}
            </span>
          </div>

          <h4 className="mt-1.5 text-base font-semibold text-[#151615] truncate">
            {label.trim() || "Untitled Vault"}
          </h4>

          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-[#151615] tabular-nums">
              {amountQor.trim() || "0"}{" "}
              <span className="text-xs font-normal text-[#696C64]">QOR</span>
            </span>
            <span className="text-xs font-mono text-[#696C64] inline-flex items-center gap-1.5">
              <span>{activeAddress ? shortenAddress(activeAddress, 4, 3) : "You"}</span>
              <ArrowRight className="w-3 h-3 text-[#FA7F62]" />
              <span>
                {isAddress(beneficiary.trim(), { strict: false })
                  ? shortenAddress(beneficiary.trim(), 4, 3)
                  : "Heir"}
              </span>
            </span>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#151615]/6 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#696C64]">
                {vaultMode === "DEADMAN" ? "Heartbeat window" : "Time-lock duration"}
              </span>
              <span className="font-mono font-semibold text-[#151615]">
                {activePreset.label}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#EFECE4] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#FA7F62] transition-all duration-300"
                style={{ width: `${activePreset.gaugePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#696C64]">
              <span>
                {vaultMode === "DEADMAN"
                  ? "Owner heartbeat resets timer"
                  : "Unlocks automatically at maturity"}
              </span>
              <span className="font-mono">
                {ownerPossessionProven ? "strictPoP: true" : "strictPoP: false"}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Real-Time Shield Slots */}
        <div className="rounded-2xl bg-[#2C3426] text-[#FAF9F5] p-5 space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#EFF2E9]/65">
            On-Chain Protection Layers
          </div>

          <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-white/10">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              <span>0x…0a02 PQC Gate</span>
            </span>
            <span className="font-mono text-[11px] text-[#86EFAC]">
              {ownerPossessionProven ? "Strict PoP" : "Registered"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-white/10">
            <span className="inline-flex items-center gap-2 font-medium">
              {vetoKey ? (
                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-white/35 shrink-0" />
              )}
              <span>0x…0a01 Veto Commitment</span>
            </span>
            <span
              className={`font-mono text-[11px] ${
                vetoKey ? "text-[#FA7F62]" : "text-white/45"
              }`}
            >
              {vetoKey ? "Armed (32 B)" : "Optional"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
            <span className="inline-flex items-center gap-2 font-medium">
              {hasNote ? (
                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-white/35 shrink-0" />
              )}
              <span>SHAKE-256 Note Digest</span>
            </span>
            <span
              className={`font-mono text-[11px] ${
                hasNote ? "text-[#86EFAC]" : "text-white/45"
              }`}
            >
              {hasNote ? shortenAddress(noteDigest, 6, 4) : "Blank"}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
