import type { Address, Hex } from "viem";
import { DIANA_CHAIN_ID } from "./qorechain/config";
import {
  type VetoKeyFile,
  buildVetoMessageHex,
  generateVetoKeyFile,
  hashRecoveryNote,
  verifyVetoSignature,
} from "./qorechain/pqc";

export type VaultModeName = "TIMELOCK" | "DEADMAN";
export type VaultStatusName = "ACTIVE" | "CLAIMED" | "CANCELLED" | "VETOED";

export interface VaultRecord {
  id: bigint;
  owner: Address;
  beneficiary: Address;
  amount: bigint;
  mode: VaultModeName;
  status: VaultStatusName;
  createdAt: number;
  unlockTime: number;
  heartbeatInterval: number;
  lastHeartbeat: number;
  noteHash: Hex;
  vetoPubkeyHash: Hex;
  ownerPossessionProven: boolean;
  strictPoP: boolean;
  vetoNonce: bigint;
  label?: string;
  txHash?: Hex;
}

export const SANDBOX_OWNER: Address =
  "0x71C9a4f2B8e03C19d4F6E2A9b0C5D7E8F1a2B3c4";
export const SANDBOX_BENEFICIARY: Address =
  "0x3A9E12B7c4D5F6801a2b3C4D5E6f708192a3B4C5";
export const SANDBOX_CONTRACT: Address =
  "0xb4A9C00000000000000000000000000000009800";

const STORAGE_KEY = "brankass_sandbox_state_v2";

export interface SandboxState {
  vaults: VaultRecord[];
  demoVetoKey: VetoKeyFile;
  lastHybridTxHash: Hex;
}

function deterministicDemoSeed(): Uint8Array {
  const seed = new Uint8Array(32);
  const label = "brankass-diana-demo-mldsa87-v1";
  for (let i = 0; i < 32; i++) {
    seed[i] = label.charCodeAt(i % label.length) ^ ((i * 37) & 0xff);
  }
  return seed;
}

export function createInitialSandboxState(): SandboxState {
  const now = Math.floor(Date.now() / 1000);
  const demoVetoKey = generateVetoKeyFile(deterministicDemoSeed());

  const vaults: VaultRecord[] = [
    {
      id: BigInt(1),
      owner: SANDBOX_OWNER,
      beneficiary: SANDBOX_BENEFICIARY,
      amount: BigInt("125000000000000000000"), // 125 QOR
      mode: "DEADMAN",
      status: "ACTIVE",
      createdAt: now - 180,
      unlockTime: 0,
      heartbeatInterval: 300, // 5 minutes live countdown
      lastHeartbeat: now - 45,
      noteHash: hashRecoveryNote(
        "Family hardware backup instructions stored in safety deposit box #14",
      ),
      vetoPubkeyHash: demoVetoKey.pubkeyKeccakHash,
      ownerPossessionProven: true,
      strictPoP: true,
      vetoNonce: BigInt(0),
      label: "Family Inheritance Switch",
      txHash:
        "0x8b4f21a9e7c30d54a1f86e09c3b4721a6d8e9f0c2a4b6d8e0f1a2b3c4d5e6f71",
    },
    {
      id: BigInt(2),
      owner: SANDBOX_OWNER,
      beneficiary: SANDBOX_OWNER,
      amount: BigInt("40000000000000000000"), // 40 QOR
      mode: "TIMELOCK",
      status: "ACTIVE",
      createdAt: now - 600,
      unlockTime: now - 12, // Mature -> ready to test Claim immediately
      heartbeatInterval: 0,
      lastHeartbeat: 0,
      noteHash:
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      vetoPubkeyHash:
        "0x0000000000000000000000000000000000000000000000000000000000000000",
      ownerPossessionProven: true,
      strictPoP: false,
      vetoNonce: BigInt(0),
      label: "Q4 Contributor Grant Cliff",
      txHash:
        "0x3c7d14e2b9a86f01c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2",
    },
    {
      id: BigInt(3),
      owner: SANDBOX_OWNER,
      beneficiary: SANDBOX_BENEFICIARY,
      amount: BigInt("310000000000000000000"), // 310 QOR
      mode: "TIMELOCK",
      status: "ACTIVE",
      createdAt: now - 86400,
      unlockTime: now + 86400 * 180,
      heartbeatInterval: 0,
      lastHeartbeat: 0,
      noteHash: hashRecoveryNote(
        "Long-term cold reserve locked until post-Q-Day migration review",
      ),
      vetoPubkeyHash: demoVetoKey.pubkeyKeccakHash,
      ownerPossessionProven: true,
      strictPoP: true,
      vetoNonce: BigInt(0),
      label: "Long-Term Reserve Vault",
      txHash:
        "0x9e1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8",
    },
  ];

  return {
    vaults,
    demoVetoKey,
    lastHybridTxHash:
      "0x5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e",
  };
}

export function loadSandboxState(): SandboxState {
  if (typeof window === "undefined") return createInitialSandboxState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSandboxState();
    const parsed = JSON.parse(raw) as {
      vaults: Array<
        Omit<VaultRecord, "id" | "amount" | "vetoNonce"> & {
          id: string;
          amount: string;
          vetoNonce: string;
        }
      >;
      demoVetoKey: VetoKeyFile;
      lastHybridTxHash: Hex;
    };
    return {
      demoVetoKey: parsed.demoVetoKey,
      lastHybridTxHash: parsed.lastHybridTxHash,
      vaults: parsed.vaults.map((v) => ({
        ...v,
        id: BigInt(v.id),
        amount: BigInt(v.amount),
        vetoNonce: BigInt(v.vetoNonce),
      })),
    };
  } catch {
    return createInitialSandboxState();
  }
}

export function saveSandboxState(state: SandboxState): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = {
      demoVetoKey: state.demoVetoKey,
      lastHybridTxHash: state.lastHybridTxHash,
      vaults: state.vaults.map((v) => ({
        ...v,
        id: v.id.toString(),
        amount: v.amount.toString(),
        vetoNonce: v.vetoNonce.toString(),
      })),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
  } catch {
    // Ignore quota errors
  }
}

export function randomSandboxTxHash(): Hex {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}` as Hex;
}

/**
 * Execute a real cryptographic FIPS-204 ML-DSA-87 verification for Sandbox Quantum Emergency Veto,
 * mirroring BrankassVault.quantumEmergencyVeto -> precompile 0x...0a01.
 */
export function verifySandboxEmergencyVeto(params: {
  vault: VaultRecord;
  pubkeyHex: Hex;
  signatureHex: Hex;
  recoveryAddress: Address;
}): { ok: true; messageHex: Hex } | { ok: false; error: string } {
  if (params.vault.status !== "ACTIVE") {
    return { ok: false, error: "Brankass: vault not active" };
  }
  if (
    params.vault.vetoPubkeyHash ===
    "0x0000000000000000000000000000000000000000000000000000000000000000"
  ) {
    return { ok: false, error: "Brankass: veto key not set" };
  }

  const messageHex = buildVetoMessageHex({
    chainId: DIANA_CHAIN_ID,
    contractAddress: SANDBOX_CONTRACT,
    vaultId: params.vault.id,
    recoveryAddress: params.recoveryAddress,
    nonce: params.vault.vetoNonce,
  });

  const valid = verifyVetoSignature(
    params.pubkeyHex,
    params.signatureHex,
    messageHex,
  );
  if (!valid) {
    return { ok: false, error: "Brankass: ML-DSA-87 verification failed" };
  }

  return { ok: true, messageHex };
}

export function getVaultDeadline(v: VaultRecord): number {
  return v.mode === "TIMELOCK"
    ? v.unlockTime
    : v.lastHeartbeat + v.heartbeatInterval;
}
