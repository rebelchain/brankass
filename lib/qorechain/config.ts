import type { Address } from "viem";

export const DIANA_CHAIN_ID = 9800;
export const DIANA_COSMOS_CHAIN_ID = "qorechain-diana" as const;

export const DIANA_EVM_RPC =
  process.env.NEXT_PUBLIC_QORE_EVM_RPC_URL || "https://evm-testnet.qore.host";

export const DIANA_REST_URL =
  process.env.NEXT_PUBLIC_QORE_REST_URL || "https://api-testnet.qore.host";

export const DIANA_EXPLORER_URL =
  process.env.NEXT_PUBLIC_QORE_EXPLORER_URL || "https://explore.qore.network";

export const GITHUB_REPO_URL = "https://github.com/rebelchain/brankass";
export const DEMO_VIDEO_URL = "https://youtu.be/Ml9IDjx90Fw";

export const DEPLOYED_DIANA_CONTRACT_ADDRESS: Address =
  "0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2";

export const DEFAULT_CONTRACT_ADDRESS = (
  process.env.NEXT_PUBLIC_BRANKASS_CONTRACT_ADDRESS ||
  DEPLOYED_DIANA_CONTRACT_ADDRESS
).trim() as Address | "";

export const PQC_VERIFY_PRECOMPILE: Address =
  "0x0000000000000000000000000000000000000a01";

export const PQC_STATUS_PRECOMPILE: Address =
  "0x0000000000000000000000000000000000000a02";

export const IQORE_PQC_V324_ABI = [
  {
    type: "function",
    name: "pqcKeyStatus",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [
      { name: "registered", type: "bool" },
      { name: "algorithmId", type: "uint8" },
      { name: "pubkey", type: "bytes" },
      { name: "possessionProven", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "pqcVerify",
    stateMutability: "view",
    inputs: [
      { name: "pubkey", type: "bytes" },
      { name: "signature", type: "bytes" },
      { name: "message", type: "bytes" },
    ],
    outputs: [{ name: "valid", type: "bool" }],
  },
] as const;

export function txExplorerUrl(hash: string): string {
  return `${DIANA_EXPLORER_URL}/tx/${hash}`;
}

export function addressExplorerUrl(address: string): string {
  return `${DIANA_EXPLORER_URL}/address/${address}`;
}

export function shortenAddress(addr: string, start = 6, end = 4): string {
  if (!addr || addr.length <= start + end + 2) return addr;
  return `${addr.slice(0, start)}…${addr.slice(-end)}`;
}

const ZERO = BigInt(0);
const WEI_PER_QOR = BigInt("1000000000000000000");
const UQOR_PER_QOR = BigInt(1000000);

export function formatQorFromWei(wei: bigint, maxDecimals = 4): string {
  const negative = wei < ZERO;
  const abs = negative ? -wei : wei;
  const whole = abs / WEI_PER_QOR;
  const frac = abs % WEI_PER_QOR;
  if (frac === ZERO) return `${negative ? "-" : ""}${whole.toString()}`;
  const fracStr = frac
    .toString()
    .padStart(18, "0")
    .slice(0, maxDecimals)
    .replace(/0+$/, "");
  return fracStr
    ? `${negative ? "-" : ""}${whole.toString()}.${fracStr}`
    : `${negative ? "-" : ""}${whole.toString()}`;
}

export function formatQorFromUqor(uqor: bigint): string {
  const whole = uqor / UQOR_PER_QOR;
  const frac = uqor % UQOR_PER_QOR;
  if (frac === ZERO) return whole.toString();
  const fracStr = frac.toString().padStart(6, "0").slice(0, 2).replace(/0+$/, "");
  return fracStr ? `${whole.toString()}.${fracStr}` : whole.toString();
}

export function formatCountdown(secondsLeft: number): string {
  if (secondsLeft <= 0) return "Ready";
  const d = Math.floor(secondsLeft / 86400);
  const h = Math.floor((secondsLeft % 86400) / 3600);
  const m = Math.floor((secondsLeft % 3600) / 60);
  const s = Math.floor(secondsLeft % 60);
  if (d > 0) return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  return `${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}
