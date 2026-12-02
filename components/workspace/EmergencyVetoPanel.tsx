"use client";

import { useState } from "react";
import { type Address, type Hex, getAddress, isAddress } from "viem";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  ExternalLink,
  KeyRound,
  Search,
  ShieldAlert,
  Upload,
} from "lucide-react";
import {
  DIANA_CHAIN_ID,
  formatQorFromWei,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import {
  ML_DSA_87_PUBKEY_BYTES,
  ML_DSA_87_SIGNATURE_BYTES,
  type VetoKeyFile,
  buildVetoMessageHex,
  parseVetoKeyFile,
  signVetoMessage,
  verifyVetoSignature,
} from "@/lib/qorechain/pqc";
import { SANDBOX_CONTRACT, type VaultRecord } from "@/lib/sandbox";

const ZERO_BYTES32 =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

export interface VetoExecutionPayload {
  vaultId: bigint;
  pubkeyHex: Hex;
  signatureHex: Hex;
  recoveryAddress: Address;
  messageHex: Hex;
}

const SANDBOX_SAMPLE_RECOVERY =
  "0x99F2A8b7C6D5e4F3a2b1C0d9e8F7A6B5c4D3e2F1";

interface EmergencyVetoPanelProps {
  mode: "sandbox" | "live";
  vaults: VaultRecord[];
  initialVaultId: bigint | null;
  autoLoadDemoSignal?: number;
  contractAddress: Address;
  walletAddress: Address | null;
  sandboxDemoKey: VetoKeyFile;
  isSubmitting: boolean;
  onLookupVault?: (vaultId: bigint) => Promise<VaultRecord | null>;
  onExecuteVeto: (
    payload: VetoExecutionPayload,
  ) => Promise<{ txHash: Hex } | null>;
}

export default function EmergencyVetoPanel({
  mode,
  vaults,
  initialVaultId,
  autoLoadDemoSignal = 0,
  contractAddress,
  walletAddress,
  sandboxDemoKey,
  isSubmitting,
  onLookupVault,
  onExecuteVeto,
}: EmergencyVetoPanelProps) {
  const vetoableVaults = vaults.filter(
    (v) => v.status === "ACTIVE" && v.vetoPubkeyHash !== ZERO_BYTES32,
  );

  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);
  const [lookupInput, setLookupInput] = useState<string>("");
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [uploadedKey, setUploadedKey] = useState<VetoKeyFile | null>(null);
  const [sandboxRecovery, setSandboxRecovery] = useState<string>(
    SANDBOX_SAMPLE_RECOVERY,
  );
  const [liveRecovery, setLiveRecovery] = useState<string>("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    txHash: Hex;
    vaultId: bigint;
    messageHex: Hex;
    signatureHex: Hex;
    recoveryAddress: Address;
  } | null>(null);

  const recoveryAddress = mode === "sandbox" ? sandboxRecovery : liveRecovery;
  const setRecoveryAddress =
    mode === "sandbox" ? setSandboxRecovery : setLiveRecovery;

  const effectiveSelectedId =
    manualSelectedId ??
    (initialVaultId
      ? initialVaultId.toString()
      : (vetoableVaults[0]?.id.toString() ?? ""));

  const selectedVault =
    vetoableVaults.find((v) => v.id.toString() === effectiveSelectedId) ??
    vetoableVaults[0] ??
    null;

  const loadedKey =
    uploadedKey ??
    (mode === "sandbox" && autoLoadDemoSignal > 0 ? sandboxDemoKey : null);

  const keyMatchesVault =
    Boolean(loadedKey && selectedVault) &&
    loadedKey!.pubkeyKeccakHash.toLowerCase() ===
      selectedVault!.vetoPubkeyHash.toLowerCase();

  const validRecovery = isAddress(recoveryAddress.trim(), { strict: false });
  const targetContract = mode === "sandbox" ? SANDBOX_CONTRACT : contractAddress;

  async function handleLookupById() {
    if (!onLookupVault) return;
    setParseError(null);
    const clean = lookupInput.trim().replace(/^#/, "");
    if (!/^\d+$/.test(clean) || BigInt(clean) <= BigInt(0)) {
      setParseError("Enter a valid positive Vault ID (e.g. 1).");
      return;
    }
    setIsLookingUp(true);
    try {
      const found = await onLookupVault(BigInt(clean));
      if (!found) {
        setParseError(`Vault #${clean} does not exist on this contract.`);
        return;
      }
      if (found.status !== "ACTIVE") {
        setParseError(`Vault #${clean} is already ${found.status}.`);
        return;
      }
      if (found.vetoPubkeyHash === ZERO_BYTES32) {
        setParseError(`Vault #${clean} has no ML-DSA-87 veto key.`);
        return;
      }
      setManualSelectedId(found.id.toString());
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Could not look up vault.");
    } finally {
      setIsLookingUp(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setParseError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVetoKeyFile(text);
      setUploadedKey(parsed);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Could not read veto keyfile.",
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setParseError(null);

    if (!selectedVault) {
      setParseError("Select an active armed vault first.");
      return;
    }
    if (!loadedKey) {
      setParseError("Load your ML-DSA-87 veto keyfile (.json) first.");
      return;
    }
    if (!keyMatchesVault) {
      setParseError("Loaded ML-DSA-87 key hash does not match the selected vault.");
      return;
    }
    if (!validRecovery) {
      setParseError("Enter a valid 0x recovery destination address.");
      return;
    }
    const normalizedRecovery = getAddress(recoveryAddress.trim().toLowerCase());

    try {
      const messageHex = buildVetoMessageHex({
        chainId: DIANA_CHAIN_ID,
        contractAddress: targetContract,
        vaultId: selectedVault.id,
        recoveryAddress: normalizedRecovery,
        nonce: selectedVault.vetoNonce,
      });

      const signatureHex = signVetoMessage(loadedKey.secretKeyHex, messageHex);
      const localValid = verifyVetoSignature(
        loadedKey.publicKeyHex,
        signatureHex,
        messageHex,
      );
      if (!localValid) {
        setParseError("Local ML-DSA-87 self-verification failed.");
        return;
      }

      const result = await onExecuteVeto({
        vaultId: selectedVault.id,
        pubkeyHex: loadedKey.publicKeyHex,
        signatureHex,
        recoveryAddress: normalizedRecovery,
        messageHex,
      });

      if (result) {
        setReceipt({
          txHash: result.txHash,
          vaultId: selectedVault.id,
          messageHex,
          signatureHex,
          recoveryAddress: normalizedRecovery,
        });
      }
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "ML-DSA-87 signing failed.",
      );
    }
  }

  const payloadSlots = [
    { label: "Domain", bytes: "17 B", val: "BRANKASS-VETO-V1|" },
    { label: "chainId", bytes: "32 B", val: `${DIANA_CHAIN_ID} (Diana)` },
    { label: "contract", bytes: "20 B", val: shortenAddress(targetContract, 6, 4) },
    {
      label: "vaultId",
      bytes: "32 B",
      val: selectedVault ? `#${selectedVault.id.toString()}` : "—",
    },
    {
      label: "recovery",
      bytes: "20 B",
      val: validRecovery ? shortenAddress(recoveryAddress.trim(), 6, 4) : "Unset",
      accent: true,
    },
    {
      label: "vetoNonce",
      bytes: "32 B",
      val: selectedVault ? selectedVault.vetoNonce.toString() : "0",
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT: 3-Step Rescue Console */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 rounded-3xl bg-white border border-[#151615]/8 p-6 sm:p-7 space-y-5 shadow-[0_8px_28px_rgba(21,22,21,0.035)]"
      >
        <div className="pb-4 border-b border-[#151615]/8 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-[#151615] tracking-tight">
              Quantum Emergency Veto
            </h3>
            <p className="mt-0.5 text-xs text-[#696C64]">
              Override a compromised classical wallet from any relayer account via{" "}
              <span className="font-mono text-[#151615]">0x…0a01</span>.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F8E6DD] text-[#E5714D] font-mono text-[11px] font-semibold shrink-0">
            FIPS-204
          </span>
        </div>

        {/* Step 1: Select Armed Vault */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="veto-vault" className="text-xs font-semibold text-[#151615]">
              01 · Target armed vault
            </label>
            {mode === "live" && onLookupVault && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Vault #"
                  aria-label="Lookup on-chain Vault ID"
                  className="w-20 px-2.5 py-1 rounded-full bg-[#FAF9F5] border border-[#151615]/12 font-mono text-xs text-[#151615]"
                />
                <button
                  type="button"
                  onClick={handleLookupById}
                  disabled={isLookingUp}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFECE4] text-[#151615] text-[11px] font-semibold hover:bg-[#FA7F62] disabled:opacity-50 cursor-pointer"
                >
                  <Search className="w-3 h-3" />
                  <span>{isLookingUp ? "…" : "Lookup"}</span>
                </button>
              </div>
            )}
          </div>

          {vetoableVaults.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/8 text-xs text-[#696C64]">
              {mode === "live"
                ? "No active armed vaults in recent range — use Lookup # above to inspect any Vault ID."
                : "No active armed vaults remaining in Sandbox. Click Reset above to restore demo vaults."}
            </div>
          ) : (
            <select
              id="veto-vault"
              value={selectedVault?.id.toString() ?? ""}
              onChange={(e) => setManualSelectedId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 text-sm font-medium text-[#151615]"
            >
              {vetoableVaults.map((v) => (
                <option key={v.id.toString()} value={v.id.toString()}>
                  Vault #{v.id.toString()} · {v.label || v.mode} (
                  {formatQorFromWei(v.amount)} QOR)
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Step 2: Load ML-DSA-87 Keyfile */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#151615]">
              02 · Offline ML-DSA-87 keyfile (.json)
            </span>
            {mode === "sandbox" && (
              <button
                type="button"
                onClick={() => {
                  setParseError(null);
                  setUploadedKey(sandboxDemoKey);
                }}
                className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[#2C3426] text-[#FAF9F5] text-[11px] font-semibold hover:bg-[#FA7F62] hover:text-[#151615] transition-colors cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Load Demo Key</span>
              </button>
            )}
          </div>

          <label className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#151615]/20 hover:border-[#FA7F62] transition-colors cursor-pointer">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white border border-[#151615]/8 flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4 text-[#2C3426]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#151615] truncate">
                  {loadedKey
                    ? `ML-DSA-87 key loaded (${ML_DSA_87_PUBKEY_BYTES.toLocaleString()} B pubkey)`
                    : "Select brankass-veto-key-*.json"}
                </div>
                <div className="font-mono text-[11px] text-[#696C64] truncate">
                  {loadedKey
                    ? shortenAddress(loadedKey.pubkeyKeccakHash, 12, 8)
                    : "Stays 100% in browser memory"}
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-white border border-[#151615]/10 text-[11px] font-semibold text-[#151615] shrink-0">
              Browse
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>

          {loadedKey && selectedVault && (
            <div
              className={`text-xs font-medium inline-flex items-center gap-1.5 ${
                keyMatchesVault ? "text-[#16A34A]" : "text-[#DC2626]"
              }`}
            >
              {keyMatchesVault ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {keyMatchesVault
                  ? `Matches Vault #${selectedVault.id.toString()} on-chain commitment`
                  : "Key hash does not match the selected vault"}
              </span>
            </div>
          )}
        </div>

        {/* Step 3: Recovery Destination */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="veto-recovery" className="text-xs font-semibold text-[#151615]">
              03 · Safe recovery wallet (0x…)
            </label>
            {mode === "live" && walletAddress && (
              <button
                type="button"
                onClick={() => setRecoveryAddress(walletAddress)}
                className="px-2.5 py-0.5 rounded-full bg-[#EFECE4] text-[11px] font-medium text-[#151615] hover:bg-[#FA7F62] transition-colors cursor-pointer"
              >
                Use connected wallet
              </button>
            )}
          </div>
          <input
            id="veto-recovery"
            type="text"
            value={recoveryAddress}
            onChange={(e) => setRecoveryAddress(e.target.value)}
            placeholder="0x… safe destination address"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/10 font-mono text-xs sm:text-sm text-[#151615]"
          />
        </div>

        {parseError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {parseError}
          </p>
        )}

        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11.5px] text-[#696C64]">
            {ML_DSA_87_SIGNATURE_BYTES.toLocaleString()} B signature · verify &amp; discard
          </span>

          <button
            type="submit"
            disabled={
              isSubmitting || !selectedVault || !loadedKey || !keyMatchesVault || !validRecovery
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#2C3426] text-[#FAF9F5] text-sm font-semibold hover:bg-[#1f261b] disabled:opacity-40 transition-all cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="w-4 h-4 text-[#FA7F62]" />
            <span>
              {isSubmitting ? "Verifying ML-DSA-87…" : "Sign with ML-DSA-87 & rescue"}
            </span>
          </button>
        </div>

        {receipt && (
          <div className="p-4 rounded-2xl bg-[#EFF2E9] border border-[#16A34A]/25 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#16A34A] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Vault #{receipt.vaultId.toString()} rescued · ML-DSA-87 verified
                </span>
              </span>
              {mode === "live" && (
                <a
                  href={txExplorerUrl(receipt.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#151615] hover:text-[#FA7F62]"
                >
                  <span>Explorer</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            <div className="font-mono text-[11px] text-[#696C64] space-y-0.5 break-all">
              <div>Tx: {shortenAddress(receipt.txHash, 16, 12)}</div>
              <div>Swept to: {shortenAddress(receipt.recoveryAddress, 12, 8)}</div>
              <div>
                4,627 B sig: {shortenAddress(receipt.signatureHex, 16, 10)}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* RIGHT: Live 153-Byte Payload & Precompile 0x…0a01 Inspector */}
      <aside className="lg:col-span-5 rounded-3xl bg-[#2C3426] text-[#FAF9F5] p-5 sm:p-6 space-y-5 shadow-[0_14px_34px_rgba(21,22,21,0.14)]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#FA7F62]">
              Live Payload Inspector
            </div>
            <h4 className="mt-0.5 font-serif italic text-[26px] leading-tight">
              153-byte rescue message
            </h4>
          </div>
          <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-[#EFF2E9]">
            0x…0a01
          </span>
        </div>

        {/* 6 Domain-Separated Byte Slots (Live-bound!) */}
        <div className="grid grid-cols-2 gap-2.5">
          {payloadSlots.map((slot) => (
            <div
              key={slot.label}
              className={`p-3 rounded-xl border ${
                slot.accent
                  ? "bg-[#FA7F62]/14 border-[#FA7F62]/60"
                  : "bg-white/6 border-white/12"
              }`}
            >
              <div className="flex items-center justify-between text-[10.5px] font-mono">
                <span className="text-[#EFF2E9]/65">{slot.label}</span>
                <span className="text-[#FA7F62] font-semibold">{slot.bytes}</span>
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-[#FAF9F5] truncate">
                {slot.val}
              </div>
            </div>
          ))}
        </div>

        {/* Live 3-Stage Verification Pipeline */}
        <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[#EFF2E9]/85">
              {selectedVault ? (
                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-white/35 shrink-0" />
              )}
              <span>1. Vault commitment locked</span>
            </span>
            <span className="font-mono text-[11px] text-[#EFF2E9]/70">
              {selectedVault ? shortenAddress(selectedVault.vetoPubkeyHash, 6, 4) : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[#EFF2E9]/85">
              {keyMatchesVault ? (
                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-white/35 shrink-0" />
              )}
              <span>2. 2,592B pubkey matches hash</span>
            </span>
            <span
              className={`font-mono text-[11px] ${
                keyMatchesVault ? "text-[#86EFAC]" : "text-white/45"
              }`}
            >
              {keyMatchesVault ? "Matched" : "Awaiting key"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[#EFF2E9]/85">
              {receipt ? (
                <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-white/35 shrink-0" />
              )}
              <span>3. Precompile 0x…0a01 sweep</span>
            </span>
            <span
              className={`font-mono text-[11px] ${
                receipt ? "text-[#FA7F62]" : "text-white/45"
              }`}
            >
              {receipt ? "VETOED" : "~84k gas"}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}
