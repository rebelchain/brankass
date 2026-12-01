"use client";

import { useState } from "react";
import { type Address, type Hex, getAddress, isAddress } from "viem";
import {
  AlertCircle,
  CheckCircle2,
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
  contractAddress: Address | "";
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

  const [selectedId, setSelectedId] = useState<string>(
    initialVaultId
      ? initialVaultId.toString()
      : (vetoableVaults[0]?.id.toString() ?? ""),
  );
  const [lookupInput, setLookupInput] = useState<string>("");
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [loadedKey, setLoadedKey] = useState<VetoKeyFile | null>(null);
  const [sandboxRecovery, setSandboxRecovery] = useState<string>(
    SANDBOX_SAMPLE_RECOVERY,
  );
  const [liveRecovery, setLiveRecovery] = useState<string>("");
  const recoveryAddress = mode === "sandbox" ? sandboxRecovery : liveRecovery;
  const setRecoveryAddress =
    mode === "sandbox" ? setSandboxRecovery : setLiveRecovery;
  const [parseError, setParseError] = useState<string | null>(null);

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
        setParseError(`Vault #${clean} is already ${found.status} and cannot be vetoed.`);
        return;
      }
      if (found.vetoPubkeyHash === ZERO_BYTES32) {
        setParseError(`Vault #${clean} was created without an ML-DSA-87 veto key.`);
        return;
      }
      setSelectedId(found.id.toString());
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Could not look up vault on-chain.");
    } finally {
      setIsLookingUp(false);
    }
  }
  const [receipt, setReceipt] = useState<{
    txHash: Hex;
    vaultId: bigint;
    messageHex: Hex;
    signatureHex: Hex;
    recoveryAddress: Address;
  } | null>(null);

  const selectedVault =
    vetoableVaults.find((v) => v.id.toString() === selectedId) ??
    vetoableVaults[0] ??
    null;

  const keyMatchesVault =
    Boolean(loadedKey && selectedVault) &&
    loadedKey!.pubkeyKeccakHash.toLowerCase() ===
      selectedVault!.vetoPubkeyHash.toLowerCase();

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setParseError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVetoKeyFile(text);
      setLoadedKey(parsed);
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
      setParseError(
        "No active vault with an armed ML-DSA-87 veto key is selected.",
      );
      return;
    }
    if (!loadedKey) {
      setParseError("Load your ML-DSA-87 veto keyfile (.json) first.");
      return;
    }
    if (!keyMatchesVault) {
      setParseError(
        "Uploaded ML-DSA-87 public key hash does not match this vault's on-chain vetoPubkeyHash.",
      );
      return;
    }
    const rawRecovery = recoveryAddress.trim();
    if (!isAddress(rawRecovery, { strict: false })) {
      setParseError("Enter a valid 0x recovery destination address.");
      return;
    }
    const normalizedRecovery = getAddress(rawRecovery.toLowerCase());

    const targetContract =
      mode === "sandbox" ? SANDBOX_CONTRACT : (contractAddress as Address);

    if (mode === "live" && !targetContract) {
      setParseError("Set your deployed BrankassVault contract address first.");
      return;
    }

    try {
      const messageHex = buildVetoMessageHex({
        chainId: DIANA_CHAIN_ID,
        contractAddress: targetContract,
        vaultId: selectedVault.id,
        recoveryAddress: normalizedRecovery,
        nonce: selectedVault.vetoNonce,
      });

      // Real deterministic FIPS-204 ML-DSA-87 signature (4,627 bytes) via @qorechain/pqc
      const signatureHex = signVetoMessage(loadedKey.secretKeyHex, messageHex);

      // Local cryptographic pre-flight verification before spending gas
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
        err instanceof Error
          ? err.message
          : "ML-DSA-87 signing or verification failed.",
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Veto Console */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 rounded-2xl bg-white border border-[#151615]/10 p-6 sm:p-8 space-y-6"
      >
        <div className="pb-5 border-b border-[#151615]/8">
          <h3 className="text-xl font-semibold text-[#151615] tracking-tight">
            Quantum Emergency Veto (Q-Day Drill)
          </h3>
          <p className="mt-1 text-sm text-[#696C64]">
            If your classical ECDSA key leaks while an EVM window is open, sign
            a domain-separated rescue order with your offline{" "}
            <span className="font-mono text-[#151615]">ML-DSA-87</span> key.{" "}
            <span className="font-mono text-[#151615]">BrankassVault</span>{" "}
            verifies the 4,627-byte signature on-chain via precompile{" "}
            <span className="font-mono text-[#151615]">0x…0a01</span> and
            transfers all funds immediately to your safe recovery address.
          </p>
        </div>

        {/* Step 1: Pick Vault */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="veto-vault"
              className="block text-xs font-medium text-[#151615]"
            >
              01. Select armed vault {mode === "live" && "(any owner / relayer rescue)"}
            </label>
            {mode === "live" && onLookupVault && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="Vault ID #"
                  aria-label="Lookup on-chain Vault ID"
                  className="w-24 px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#151615]/15 font-mono text-xs text-[#151615]"
                />
                <button
                  type="button"
                  onClick={handleLookupById}
                  disabled={isLookingUp}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF2E9] text-[#151615] text-xs font-medium hover:bg-[#e3e8db] disabled:opacity-50 cursor-pointer"
                >
                  <Search className="w-3 h-3" />
                  <span>{isLookingUp ? "Loading…" : "Lookup"}</span>
                </button>
              </div>
            )}
          </div>
          {vetoableVaults.length === 0 ? (
            <p className="mt-2 text-xs text-[#696C64]">
              {mode === "live"
                ? "No active armed vaults currently open on-chain (or enter a Vault ID above to inspect)."
                : "No active vaults with an ML-DSA-87 veto key found. Create a vault with a generated veto key first."}
            </p>
          ) : (
            <select
              id="veto-vault"
              value={selectedVault?.id.toString() ?? ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 text-sm text-[#151615]"
            >
              {vetoableVaults.map((v) => (
                <option key={v.id.toString()} value={v.id.toString()}>
                  Vault #{v.id.toString()} — {v.label || v.mode} (
                  {formatQorFromWei(v.amount)} QOR)
                </option>
              ))}
            </select>
          )}
          {selectedVault && (
            <div className="mt-2 font-mono text-[11px] text-[#696C64]">
              On-chain vetoPubkeyHash:{" "}
              {shortenAddress(selectedVault.vetoPubkeyHash, 14, 10)} · Nonce:{" "}
              {selectedVault.vetoNonce.toString()}
            </div>
          )}
        </div>

        {/* Step 2: Load ML-DSA-87 Keyfile */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#151615]">
              02. Load ML-DSA-87 veto keyfile (.json)
            </span>
            {mode === "sandbox" && (
              <button
                type="button"
                onClick={() => {
                  setParseError(null);
                  setLoadedKey(sandboxDemoKey);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2C3426] underline underline-offset-4 hover:text-[#FA7F62] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Load Sandbox Demo ML-DSA-87 Key</span>
              </button>
            )}
          </div>

          <label className="mt-2 flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-[#FAF9F5] border border-dashed border-[#151615]/20 hover:border-[#FA7F62] transition-colors cursor-pointer">
            <div className="flex items-center gap-3 min-w-0">
              <Upload className="w-4 h-4 text-[#696C64] shrink-0" />
              <span className="text-xs text-[#151615] truncate">
                {loadedKey
                  ? `Loaded ML-DSA-87 key (${shortenAddress(loadedKey.pubkeyKeccakHash, 12, 8)})`
                  : "Choose brankass-veto-key-*.json from your device"}
              </span>
            </div>
            <span className="text-xs font-medium text-[#696C64] shrink-0">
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
              className={`mt-2 text-xs font-medium inline-flex items-center gap-1.5 ${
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
                  ? `Public key matches Vault #${selectedVault.id.toString()} on-chain commitment (${ML_DSA_87_PUBKEY_BYTES} bytes)`
                  : "Public key hash does not match the selected vault"}
              </span>
            </div>
          )}
        </div>

        {/* Step 3: Safe Recovery Destination */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="veto-recovery"
              className="block text-xs font-medium text-[#151615]"
            >
              03. Safe recovery destination address (0x…)
            </label>
            {mode === "live" && walletAddress && (
              <button
                type="button"
                onClick={() => setRecoveryAddress(walletAddress)}
                className="text-xs font-medium text-[#2C3426] underline underline-offset-4 hover:text-[#FA7F62] cursor-pointer"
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
            placeholder="0x… (safe recovery wallet address)"
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#151615]/12 font-mono text-sm text-[#151615]"
          />
        </div>

        {parseError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {parseError}
          </p>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#696C64] font-mono tabular-nums">
            Signature: {ML_DSA_87_SIGNATURE_BYTES.toLocaleString()} bytes · ~84k
            precompile / ~303k tx gas
          </div>
          <button
            type="submit"
            disabled={
              isSubmitting || !selectedVault || !loadedKey || !keyMatchesVault
            }
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2C3426] text-[#FAF9F5] text-sm font-semibold hover:bg-[#1f261b] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="w-4 h-4 text-[#FA7F62]" />
            <span>
              {isSubmitting
                ? "Verifying ML-DSA-87…"
                : "Sign with ML-DSA-87 & rescue funds"}
            </span>
          </button>
        </div>

        {/* Cryptographic Verification Proof Receipt */}
        {receipt && (
          <div className="mt-4 p-5 rounded-xl bg-[#EFF2E9] border border-[#151615]/10 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#16A34A] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Vault #{receipt.vaultId.toString()} rescued — ML-DSA-87
                  verified
                </span>
              </span>
              {mode === "live" && (
                <a
                  href={txExplorerUrl(receipt.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#151615] hover:text-[#FA7F62]"
                >
                  <span>Explorer</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            <div className="font-mono text-[11px] text-[#696C64] space-y-1 break-all">
              <div>Tx hash: {receipt.txHash}</div>
              <div>Recovery destination: {receipt.recoveryAddress}</div>
              <div>
                Signed payload ({(receipt.messageHex.length - 2) / 2} B):{" "}
                {shortenAddress(receipt.messageHex, 18, 12)}
              </div>
              <div>
                ML-DSA-87 signature ({(receipt.signatureHex.length - 2) / 2} B):{" "}
                {shortenAddress(receipt.signatureHex, 18, 12)}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Right Threat Model Reference */}
      <aside className="lg:col-span-4 rounded-2xl bg-[#F8E6DD] text-[#151615] p-6 space-y-4 border border-[#151615]/8">
        <div>
          <p className="text-xs text-[#696C64]">On-chain cryptography</p>
          <h4 className="mt-1 font-serif italic text-[28px] leading-tight">
            Why 0x…0a01 matters
          </h4>
        </div>
        <p className="text-xs leading-relaxed text-[#696C64]">
          On standard Ethereum, verifying a 4,627-byte FIPS-204 ML-DSA-87
          signature in Solidity exceeds block gas limits, forcing projects to
          rely on off-chain ZK provers and custom wallet snaps.
        </p>
        <p className="text-xs leading-relaxed text-[#696C64]">
          On QoreChain Diana Testnet, precompile{" "}
          <span className="font-mono text-[#151615]">0x…0a01</span> verifies the
          raw ML-DSA-87 signature natively in ~84,000 precompile gas (302,768
          total tx gas measured on Diana)—and Brankass discards both the
          2,592-byte public key and 4,627-byte signature after verification so
          contract state stays tiny.
        </p>
        <div className="pt-3 border-t border-[#151615]/10 text-[11px] font-mono text-[#151615] space-y-1">
          <div>Domain: BRANKASS-VETO-V1</div>
          <div>Bound: chainId · contract · vaultId · recovery · nonce</div>
          <div>Standard: NIST FIPS-204 ML-DSA-87</div>
        </div>
      </aside>
    </div>
  );
}
