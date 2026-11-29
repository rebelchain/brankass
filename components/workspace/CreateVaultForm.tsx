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
  Check,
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
  isSubmitting: boolean;
  onSubmit: (payload: CreateVaultPayload) => Promise<void>;
}

const DURATION_PRESETS = [
  { label: "60s Demo", seconds: 60 },
  { label: "5 min", seconds: 300 },
  { label: "1 day", seconds: 86400 },
  { label: "30 days", seconds: 86400 * 30 },
  { label: "1 year", seconds: 86400 * 365 },
] as const;

const ZERO_BYTES32: Hex =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export default function CreateVaultForm({
  mode,
  activeAddress,
  isSubmitting,
  onSubmit,
}: CreateVaultFormProps) {
  const [vaultMode, setVaultMode] = useState<VaultModeName>("DEADMAN");
  const [label, setLabel] = useState("Long-Term Post-Quantum Vault");
  const [beneficiary, setBeneficiary] = useState<string>(
    mode === "sandbox" ? SANDBOX_BENEFICIARY : "",
  );
  const [amountQor, setAmountQor] = useState("0.1");
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [recoveryNote, setRecoveryNote] = useState("");
  const [strictPoP, setStrictPoP] = useState(false);
  const [vetoKey, setVetoKey] = useState<VetoKeyFile | null>(null);
  const [downloadedKey, setDownloadedKey] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const noteDigest = hashRecoveryNote(recoveryNote);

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

    if (!Number.isFinite(durationSeconds) || durationSeconds < 60) {
      setValidationError("Duration must be at least 60 seconds.");
      return;
    }

    await onSubmit({
      label: label.trim() || "Brankass Vault",
      beneficiary: normalizedBeneficiary,
      amountWei,
      mode: vaultMode,
      durationSeconds: Math.floor(durationSeconds),
      noteHash: noteDigest,
      vetoPubkeyHash: vetoKey ? vetoKey.pubkeyKeccakHash : ZERO_BYTES32,
      strictPoP,
      generatedKeyFile: vetoKey,
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Form Surface */}
      <form
        onSubmit={handleFormSubmit}
        className="lg:col-span-8 rounded-2xl bg-white border border-[#151615]/10 p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#151615]/8">
          <div>
            <h3 className="text-xl font-semibold text-[#151615] tracking-tight">
              Configure a new vault
            </h3>
            <p className="mt-1 text-sm text-[#696C64]">
              Enforced on-chain via precompile{" "}
              <span className="font-mono text-[#151615]">0x…0a02</span>{" "}
              (ML-DSA-87 key gate).
            </p>
          </div>

          {/* Segmented Vault Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFF2E9] self-start">
            <button
              type="button"
              onClick={() => setVaultMode("DEADMAN")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                vaultMode === "DEADMAN"
                  ? "bg-white text-[#151615] shadow-xs"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Dead Man&apos;s Switch</span>
            </button>
            <button
              type="button"
              onClick={() => setVaultMode("TIMELOCK")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                vaultMode === "TIMELOCK"
                  ? "bg-white text-[#151615] shadow-xs"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Time-Lock</span>
            </button>
          </div>
        </div>

        {/* Vault Label & Deposit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="vault-label"
              className="block text-xs font-medium text-[#151615]"
            >
              Vault label (local display)
            </label>
            <input
              id="vault-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Family Reserve"
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 text-sm text-[#151615] placeholder:text-[#C3C4C1]"
            />
          </div>

          <div>
            <label
              htmlFor="vault-amount"
              className="block text-xs font-medium text-[#151615]"
            >
              Deposit amount (QOR)
            </label>
            <input
              id="vault-amount"
              type="text"
              inputMode="decimal"
              value={amountQor}
              onChange={(e) => setAmountQor(e.target.value)}
              placeholder="0.1"
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 font-mono text-sm text-[#151615] tabular-nums"
            />
          </div>
        </div>

        {/* Beneficiary Address */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="vault-beneficiary"
              className="block text-xs font-medium text-[#151615]"
            >
              Beneficiary address (0x EVM format)
            </label>
            <div className="flex items-center gap-3 text-xs text-[#696C64]">
              {activeAddress && (
                <button
                  type="button"
                  onClick={() => setBeneficiary(activeAddress)}
                  className="underline underline-offset-2 hover:text-[#151615] cursor-pointer"
                >
                  Use my address
                </button>
              )}
              <button
                type="button"
                onClick={() => setBeneficiary(SANDBOX_BENEFICIARY)}
                className="underline underline-offset-2 hover:text-[#151615] cursor-pointer"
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
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 font-mono text-sm text-[#151615] placeholder:text-[#C3C4C1]"
          />
        </div>

        {/* Duration / Heartbeat Interval */}
        <div>
          <label
            htmlFor="vault-duration"
            className="block text-xs font-medium text-[#151615]"
          >
            {vaultMode === "DEADMAN"
              ? "Check-in (Heartbeat) interval in seconds"
              : "Lock duration in seconds"}
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDurationSeconds(preset.seconds)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  durationSeconds === preset.seconds
                    ? "bg-[#2C3426] text-[#FAF9F5]"
                    : "bg-[#EFF2E9] text-[#151615] hover:bg-[#e3e8db]"
                }`}
              >
                {preset.label}
              </button>
            ))}
            <input
              id="vault-duration"
              type="number"
              min={60}
              max={315360000}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="w-28 px-3 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#151615]/12 font-mono text-xs text-[#151615] tabular-nums"
            />
          </div>
          <p className="mt-1.5 text-xs text-[#696C64]">
            Tip for judges: pick{" "}
            <span className="font-medium text-[#151615]">60s Demo</span> to test
            the complete lock, heartbeat, expiry, and claim lifecycle in under
            two minutes.
          </p>
        </div>

        {/* Privacy-Preserving Recovery Note Hash */}
        <div>
          <label
            htmlFor="vault-note"
            className="block text-xs font-medium text-[#151615]"
          >
            Optional recovery note (hashed locally with SHAKE-256 — never stored
            plaintext)
          </label>
          <textarea
            id="vault-note"
            rows={2}
            value={recoveryNote}
            onChange={(e) => setRecoveryNote(e.target.value)}
            placeholder="e.g. Estate instructions envelope stored at notary office #4"
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 text-sm text-[#151615] placeholder:text-[#C3C4C1] resize-none"
          />
          <div className="mt-1.5 font-mono text-[11px] text-[#696C64] truncate">
            On-chain SHAKE-256 commitment: {noteDigest}
          </div>
        </div>

        {/* ML-DSA-87 Quantum Emergency Veto Key Section */}
        <div className="pt-5 border-t border-[#151615]/8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-[#151615]">
                Quantum Emergency Veto Key (ML-DSA-87)
              </h4>
              <p className="mt-0.5 text-xs text-[#696C64]">
                Generates a FIPS-204 keypair locally. Only its 32-byte{" "}
                <span className="font-mono">keccak256</span> hash is stored
                on-chain (pay-to-pubkey-hash).
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateVetoKey}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFF2E9] text-[#151615] text-xs font-medium hover:bg-[#e3e8db] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {vetoKey
                  ? "Regenerate ML-DSA-87 key"
                  : "Generate ML-DSA-87 key"}
              </span>
            </button>
          </div>

          {vetoKey && (
            <div className="mt-4 p-4 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-medium text-[#16A34A] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>ML-DSA-87 keypair ready (2,592-byte public key)</span>
                </div>
                <div className="font-mono text-xs text-[#696C64] truncate">
                  Hash committed on-chain:{" "}
                  {shortenAddress(vetoKey.pubkeyKeccakHash, 14, 10)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadKeyFile(vetoKey)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2C3426] text-[#FAF9F5] text-xs font-medium hover:bg-[#1f261b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {downloadedKey ? "Keyfile saved" : "Download keyfile (.json)"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Strict PoP Option */}
        <label className="flex items-start gap-3 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={strictPoP}
            onChange={(e) => setStrictPoP(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#2C3426] rounded cursor-pointer"
          />
          <span className="text-xs leading-relaxed text-[#696C64]">
            <span className="font-medium text-[#151615]">
              Require Proof-of-Possession (Strict v3.2.4 PoP)
            </span>{" "}
            — Enforces{" "}
            <span className="font-mono">possessionProven == true</span> from
            precompile <span className="font-mono">0x…0a02</span>. Leave
            unchecked if your testnet key was registered without PoP.
          </span>
        </label>

        {validationError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {validationError}
          </p>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#696C64]">
            {mode === "sandbox"
              ? "Executes instantly in browser sandbox (no testnet gas)."
              : "Requires open EVM authorisation window on Diana Testnet (9800)."}
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FA7F62] text-[#151615] text-sm font-semibold hover:bg-[#f57456] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {isSubmitting
                ? "Confirming vault…"
                : mode === "sandbox"
                  ? "Create sandbox vault"
                  : "Create vault on Diana"}
            </span>
          </button>
        </div>
      </form>

      {/* Right Context Column: Plain-Language Security Summary */}
      <aside className="lg:col-span-4 rounded-2xl bg-[#2C3426] text-[#FAF9F5] p-6 space-y-5">
        <div>
          <p className="text-xs text-[#EFF2E9]/70">
            How Brankass protects this vault
          </p>
          <h4 className="mt-1.5 font-serif italic text-[28px] leading-tight">
            Three native layers
          </h4>
        </div>

        <ol className="space-y-4 text-xs leading-relaxed text-[#EFF2E9]/85">
          <li className="pb-4 border-b border-[#FAF9F5]/12">
            <span className="block font-semibold text-[#FAF9F5]">
              01. Hybrid-Signed EVM Window
            </span>
            Opening a Coin-60 session on QoreChain requires a Cosmos-lane{" "}
            <span className="font-mono">MsgOpenEVMWindow</span> co-signed with{" "}
            <span className="font-mono">ML-DSA-87</span>.
          </li>
          <li className="pb-4 border-b border-[#FAF9F5]/12">
            <span className="block font-semibold text-[#FAF9F5]">
              02. On-Chain Key Status Gate (0x…0a02)
            </span>
            <span className="font-mono">BrankassVault.createVault</span> queries
            QoreChain&apos;s precompile directly in Solidity and rejects
            accounts without an ML-DSA-87 key.
          </li>
          <li>
            <span className="block font-semibold text-[#FAF9F5]">
              03. ML-DSA-87 Emergency Veto (0x…0a01)
            </span>
            If a classical key leaks during Q-Day, your downloaded veto keyfile
            rescues funds on-chain by verifying a 4,627-byte ML-DSA-87 signature
            in Solidity.
          </li>
        </ol>
      </aside>
    </div>
  );
}
