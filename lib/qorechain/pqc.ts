import { mldsa87, pubkeyHash, shake256 } from "@qorechain/pqc";
import {
  type Address,
  type Hex,
  encodePacked,
  getAddress,
  hexToBytes,
  keccak256,
  toHex,
} from "viem";

export const ML_DSA_87_PUBKEY_BYTES = 2592;
export const ML_DSA_87_SIGNATURE_BYTES = 4627;

export interface VetoKeyFile {
  version: "brankass-veto-key-v1";
  algorithm: "ML-DSA-87";
  standard: "NIST FIPS-204";
  createdAt: string;
  publicKeyHex: Hex;
  secretKeyHex: Hex;
  pubkeyKeccakHash: Hex;
  pubkeyShake256Hash: Hex;
}

export interface VetoMessageParams {
  chainId: number;
  contractAddress: Address;
  vaultId: bigint;
  recoveryAddress: Address;
  nonce: bigint;
}

/**
 * Generate a real FIPS-204 ML-DSA-87 keypair locally in the browser using @qorechain/pqc.
 * Only the 32-byte keccak256 hash of the 2,592-byte public key is ever committed to contract state.
 */
export function generateVetoKeyFile(seed?: Uint8Array): VetoKeyFile {
  const { publicKey, secretKey } = mldsa87.keygen(seed);
  const publicKeyHex = toHex(publicKey);
  const secretKeyHex = toHex(secretKey);
  const pubkeyKeccakHash = keccak256(publicKeyHex);
  const pubkeyShake256Hash = toHex(pubkeyHash(publicKey, 32));

  return {
    version: "brankass-veto-key-v1",
    algorithm: "ML-DSA-87",
    standard: "NIST FIPS-204",
    createdAt: new Date().toISOString(),
    publicKeyHex,
    secretKeyHex,
    pubkeyKeccakHash,
    pubkeyShake256Hash,
  };
}

/**
 * Construct the exact domain-separated byte payload that BrankassVault._buildVetoMessage hashes
 * and passes into QoreChain's PQC Verify precompile (0x...0a01).
 */
export function buildVetoMessageHex(params: VetoMessageParams): Hex {
  const normalizedContract = getAddress(params.contractAddress.toLowerCase());
  const normalizedRecovery = getAddress(params.recoveryAddress.toLowerCase());
  return encodePacked(
    ["string", "uint256", "address", "uint256", "address", "uint256"],
    [
      "BRANKASS-VETO-V1|",
      BigInt(params.chainId),
      normalizedContract,
      params.vaultId,
      normalizedRecovery,
      params.nonce,
    ],
  );
}

/**
 * Produce a deterministic 4,627-byte FIPS-204 ML-DSA-87 signature over the veto message.
 */
export function signVetoMessage(secretKeyHex: Hex, messageHex: Hex): Hex {
  const sk = hexToBytes(secretKeyHex);
  const msg = hexToBytes(messageHex);
  const sig = mldsa87.sign(sk, msg);
  return toHex(sig);
}

/**
 * Verify a 4,627-byte ML-DSA-87 signature locally against a 2,592-byte public key.
 * Matches QoreChain's on-chain precompile 0x...0a01 byte-for-byte.
 */
export function verifyVetoSignature(
  publicKeyHex: Hex,
  signatureHex: Hex,
  messageHex: Hex,
): boolean {
  try {
    const pk = hexToBytes(publicKeyHex);
    const sig = hexToBytes(signatureHex);
    const msg = hexToBytes(messageHex);
    if (
      pk.length !== ML_DSA_87_PUBKEY_BYTES ||
      sig.length !== ML_DSA_87_SIGNATURE_BYTES
    ) {
      return false;
    }
    return mldsa87.verify(pk, msg, sig);
  } catch {
    return false;
  }
}

/**
 * Hash a recovery note locally with SHAKE-256 (32 bytes) so plaintext instructions
 * never leave the user's device.
 */
export function hashRecoveryNote(note: string): Hex {
  const trimmed = note.trim();
  if (!trimmed) {
    return "0x0000000000000000000000000000000000000000000000000000000000000000";
  }
  const bytes = new TextEncoder().encode(trimmed);
  return toHex(shake256(bytes, 32));
}

export function parseVetoKeyFile(rawJson: string): VetoKeyFile {
  const parsed = JSON.parse(rawJson) as Partial<VetoKeyFile>;
  if (!parsed.publicKeyHex || !parsed.secretKeyHex) {
    throw new Error("Keyfile is missing publicKeyHex or secretKeyHex.");
  }
  const pkBytes = hexToBytes(parsed.publicKeyHex);
  if (pkBytes.length !== ML_DSA_87_PUBKEY_BYTES) {
    throw new Error(
      `Invalid ML-DSA-87 public key length: expected ${ML_DSA_87_PUBKEY_BYTES} bytes, got ${pkBytes.length}.`,
    );
  }
  const pubkeyKeccakHash = keccak256(parsed.publicKeyHex);
  return {
    version: "brankass-veto-key-v1",
    algorithm: "ML-DSA-87",
    standard: "NIST FIPS-204",
    createdAt: parsed.createdAt || new Date().toISOString(),
    publicKeyHex: parsed.publicKeyHex,
    secretKeyHex: parsed.secretKeyHex,
    pubkeyKeccakHash,
    pubkeyShake256Hash:
      parsed.pubkeyShake256Hash || toHex(pubkeyHash(pkBytes, 32)),
  };
}
