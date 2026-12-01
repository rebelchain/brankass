import {
  type EvmWindow,
  classifyEvmWindowRejection,
  evmWindowStatus,
  qorechainTestnet,
  toQorAddress,
} from "@qorechain/evm";
import {
  EVM_WINDOW_REMEDIES,
  addQoreEvmToWallet,
  connectQorex,
  getQorexNative,
  hasQorexSignAndBroadcast,
  qorexSignAndBroadcast,
} from "@qorechain/wallet-adapter";
import {
  type Address,
  type EIP1193Provider,
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  http,
} from "viem";
import {
  DIANA_CHAIN_ID,
  DIANA_COSMOS_CHAIN_ID,
  DIANA_EVM_RPC,
  DIANA_EXPLORER_URL,
  DIANA_REST_URL,
  IQORE_PQC_V324_ABI,
  PQC_STATUS_PRECOMPILE,
} from "./config";

export const dianaChain = defineChain({
  id: qorechainTestnet.id,
  name: qorechainTestnet.name,
  nativeCurrency: qorechainTestnet.nativeCurrency,
  rpcUrls: {
    default: { http: [DIANA_EVM_RPC] },
  },
  blockExplorers: {
    default: { name: "QoreChain Explorer", url: DIANA_EXPLORER_URL },
  },
  testnet: true,
});

export interface DiscoveredProvider {
  id: string;
  name: string;
  rdns: string;
  icon?: string;
  isQoreX: boolean;
  provider: EIP1193Provider;
}

export interface AccountPqcStatus {
  registered: boolean;
  algorithmId: number;
  possessionProven: boolean;
  qorAddress: string;
  source: "precompile" | "rest" | "unavailable";
}

export interface OpenWindowResult {
  txHash: string;
  code: number;
  height?: number;
}

export function createDianaPublicClient() {
  return createPublicClient({
    chain: dianaChain,
    transport: http(DIANA_EVM_RPC),
  });
}

export function createDianaWalletClient(provider: EIP1193Provider, account: Address) {
  return createWalletClient({
    account,
    chain: dianaChain,
    transport: custom(provider),
  });
}

/**
 * Discover injected EVM wallets via EIP-6963 (the standard QoreX uses to coexist
 * cleanly alongside MetaMask), with a fallback to window.ethereum.
 */
export function discoverEip6963Providers(timeoutMs = 250): Promise<DiscoveredProvider[]> {
  if (typeof window === "undefined") return Promise.resolve([]);

  return new Promise((resolve) => {
    const found = new Map<string, DiscoveredProvider>();

    const onAnnounce = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          info?: { uuid?: string; name?: string; rdns?: string; icon?: string };
          provider?: EIP1193Provider;
        }>
      ).detail;
      if (!detail?.provider || !detail?.info) return;
      const rdns = detail.info.rdns || "";
      const name = detail.info.name || "Injected Wallet";
      const id = detail.info.uuid || rdns || name;
      const isQoreX =
        rdns.toLowerCase().includes("qorex") ||
        rdns.toLowerCase().includes("qorechain") ||
        name.toLowerCase().includes("qorex");

      found.set(id, {
        id,
        name,
        rdns,
        icon: detail.info.icon,
        isQoreX,
        provider: detail.provider,
      });
    };

    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));

    window.setTimeout(() => {
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
      const list = Array.from(found.values());

      // Legacy window.ethereum fallback if no EIP-6963 providers announced
      const winEth = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
      if (list.length === 0 && winEth) {
        list.push({
          id: "legacy-window-ethereum",
          name: "Browser Wallet",
          rdns: "window.ethereum",
          isQoreX: false,
          provider: winEth,
        });
      }

      // Prioritize QoreX first
      list.sort((a, b) => Number(b.isQoreX) - Number(a.isQoreX));
      resolve(list);
    }, timeoutMs);
  });
}

/**
 * Add / switch the connected EVM provider to QoreChain Diana Testnet (9800).
 */
export async function ensureDianaNetwork(provider: EIP1193Provider): Promise<void> {
  const chainHex = `0x${DIANA_CHAIN_ID.toString(16)}`;
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: chainHex }],
    });
  } catch {
    await addQoreEvmToWallet(provider, {
      evmChainId: DIANA_CHAIN_ID,
      rpcUrl: DIANA_EVM_RPC,
      explorerUrl: DIANA_EXPLORER_URL,
      testnet: true,
    });
  }
}

/**
 * Inspect live ML-DSA-87 registration & Proof-of-Possession status for an EVM address
 * using QoreChain's active 0x...0a02 precompile, with Cosmos REST fallback.
 */
export async function fetchAccountPqcStatus(evmAddress: Address): Promise<AccountPqcStatus> {
  const qorAddress = toQorAddress(evmAddress);
  const publicClient = createDianaPublicClient();

  try {
    const [registered, algorithmId, , possessionProven] = await publicClient.readContract({
      address: PQC_STATUS_PRECOMPILE,
      abi: IQORE_PQC_V324_ABI,
      functionName: "pqcKeyStatus",
      args: [evmAddress],
    });
    return {
      registered,
      algorithmId: Number(algorithmId),
      possessionProven,
      qorAddress,
      source: "precompile",
    };
  } catch {
    // Fallback to public Cosmos REST endpoint GET /qorechain/pqc/v1/account/{address}
    // Observed response on qorechain-diana (2026-12-01):
    //   { "found": true, "account": { "address": "qor1...", "public_key": "<base64>", ... } }
    //   { "found": false, "account": null }
    try {
      const res = await fetch(`${DIANA_REST_URL}/qorechain/pqc/v1/account/${qorAddress}`);
      if (res.ok) {
        const data = (await res.json()) as {
          found?: boolean;
          account?: {
            public_key?: string;
            algorithm_id?: number;
            possession_proven?: boolean;
          } | null;
        };
        const registered = Boolean(data.found && data.account?.public_key);
        return {
          registered,
          algorithmId: Number(data.account?.algorithm_id ?? (registered ? 1 : 0)),
          possessionProven: Boolean(data.account?.possession_proven),
          qorAddress,
          source: "rest",
        };
      }
    } catch {
      // Ignore network fallback failure
    }
    return {
      registered: false,
      algorithmId: 0,
      possessionProven: false,
      qorAddress,
      source: "unavailable",
    };
  }
}

/**
 * Poll live EVM Authorisation Window status over QoreChain Cosmos REST.
 */
export async function fetchLiveEvmWindow(evmAddress: Address): Promise<EvmWindow | null> {
  try {
    return await evmWindowStatus({
      rest: DIANA_REST_URL,
      address: evmAddress,
    });
  } catch {
    return null;
  }
}

export function isQorexNativeAvailable(): boolean {
  if (typeof window === "undefined") return false;
  const native = getQorexNative();
  return hasQorexSignAndBroadcast(native);
}

function encodeVarint(n: number): number[] {
  const out: number[] = [];
  let v = n >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
  return out;
}

function encodeLengthDelimited(fieldNum: number, bytes: Uint8Array): Uint8Array {
  const header = new Uint8Array([
    (fieldNum << 3) | 2,
    ...encodeVarint(bytes.length),
  ]);
  const out = new Uint8Array(header.length + bytes.length);
  out.set(header, 0);
  out.set(bytes, header.length);
  return out;
}

/**
 * Protobuf-encode a Cosmos SDK `/cosmos.bank.v1beta1.MsgSend` message.
 */
export function encodeBankMsgSend(params: {
  fromAddress: string;
  toAddress: string;
  denom: string;
  amount: string;
}): Uint8Array {
  const enc = new TextEncoder();
  const denomField = encodeLengthDelimited(1, enc.encode(params.denom));
  const amountField = encodeLengthDelimited(2, enc.encode(params.amount));
  const coinBytes = new Uint8Array(denomField.length + amountField.length);
  coinBytes.set(denomField, 0);
  coinBytes.set(amountField, denomField.length);

  const f1 = encodeLengthDelimited(1, enc.encode(params.fromAddress));
  const f2 = encodeLengthDelimited(2, enc.encode(params.toAddress));
  const f3 = encodeLengthDelimited(3, coinBytes);

  const msg = new Uint8Array(f1.length + f2.length + f3.length);
  msg.set(f1, 0);
  msg.set(f2, f1.length);
  msg.set(f3, f1.length + f2.length);
  return msg;
}

/**
 * Trigger a REAL hybrid-signed (secp256k1 + ML-DSA-87) Cosmos-lane self-transfer (1 uqor)
 * via QoreX (`qorexSignAndBroadcast`).
 *
 * Note: QoreX intentionally refuses dApp-originated `MsgOpenEVMWindow` calls for account
 * security (users open EVM authorisation windows directly inside the QoreX extension).
 * This hybrid check-in lets users verify their live hybrid ML-DSA-87 signing path directly
 * from Brankass.
 */
export async function sendHybridCheckInViaQorex(params: {
  evmAddress: Address;
  memo?: string;
}): Promise<OpenWindowResult> {
  const native = getQorexNative();
  if (!hasQorexSignAndBroadcast(native)) {
    throw new Error(
      "QoreX native hybrid signer was not detected in this browser. Make sure the QoreX extension is unlocked.",
    );
  }

  await connectQorex({ chainId: DIANA_COSMOS_CHAIN_ID, provider: native });

  const sender = toQorAddress(params.evmAddress);
  const value = encodeBankMsgSend({
    fromAddress: sender,
    toAddress: sender,
    denom: "uqor",
    amount: "1",
  });

  const result = await qorexSignAndBroadcast({
    chainId: DIANA_COSMOS_CHAIN_ID,
    messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value }],
    memo: params.memo ?? "Brankass: ML-DSA-87 hybrid check-in",
    gasLimit: 300_000,
    provider: native,
  });

  if (result.code !== 0) {
    throw new Error(`Hybrid MsgSend rejected with chain code ${result.code}.`);
  }

  return {
    txHash: result.txHash,
    code: result.code,
    height: result.height,
  };
}

/**
 * Translate QoreChain EVM / PQC errors (codes 26, 27, 28, Coin-118 mismatch, user rejection)
 * into concise, actionable recovery guidance.
 */
export function explainQoreChainError(err: unknown): string {
  const kind = classifyEvmWindowRejection(err);
  if (kind) {
    const base = EVM_WINDOW_REMEDIES[kind];
    return `${base} Make sure your active QoreX account is an Ethereum (Coin Type 60 / eth_secp256k1) account.`;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.toLowerCase().includes("user rejected") || msg.toLowerCase().includes("denied")) {
    return "Transaction cancelled in wallet.";
  }
  if (msg.toLowerCase().includes("nonce too low")) {
    return "EVM nonce advanced after opening an authorisation window. Wait 2 seconds and retry so the latest nonce is read.";
  }
  if (msg.includes("Brankass:")) {
    const idx = msg.indexOf("Brankass:");
    return msg.slice(idx).split("\n")[0];
  }
  return msg.length > 220 ? `${msg.slice(0, 220)}…` : msg;
}
