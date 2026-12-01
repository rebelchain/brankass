"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { EvmWindow } from "@qorechain/evm";
import { type Address, type EIP1193Provider, type Hex, isAddress } from "viem";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Wallet,
  X,
} from "lucide-react";
import {
  brankassVaultAbi,
  brankassVaultBytecode,
} from "@/contracts/BrankassVault.artifact";
import {
  DEFAULT_CONTRACT_ADDRESS,
  DIANA_CHAIN_ID,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import {
  type AccountPqcStatus,
  type DiscoveredProvider,
  createDianaPublicClient,
  createDianaWalletClient,
  discoverEip6963Providers,
  ensureDianaNetwork,
  explainQoreChainError,
  fetchAccountPqcStatus,
  fetchLiveEvmWindow,
  isQorexNativeAvailable,
  sendHybridCheckInViaQorex,
} from "@/lib/qorechain/network";
import {
  SANDBOX_OWNER,
  type SandboxState,
  type VaultModeName,
  type VaultRecord,
  type VaultStatusName,
  createInitialSandboxState,
  loadSandboxState,
  randomSandboxTxHash,
  saveSandboxState,
  verifySandboxEmergencyVeto,
} from "@/lib/sandbox";
import CreateVaultForm, { type CreateVaultPayload } from "./CreateVaultForm";
import EmergencyVetoPanel, { type VetoExecutionPayload } from "./EmergencyVetoPanel";
import QuantumReadinessPanel from "./QuantumReadinessPanel";
import VaultList from "./VaultList";

type WorkspaceTab = "create" | "vaults" | "veto";
type ExecutionMode = "sandbox" | "live";

const MODE_NAMES: readonly VaultModeName[] = ["TIMELOCK", "DEADMAN"];
const STATUS_NAMES: readonly VaultStatusName[] = [
  "ACTIVE",
  "CLAIMED",
  "CANCELLED",
  "VETOED",
];

const CONTRACT_STORAGE_KEY = "brankass_diana_contract_v1";

interface BannerMessage {
  kind: "success" | "error" | "info";
  text: string;
  txHash?: string;
}

export default function BrankassWorkspace() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const initialModeParam = searchParams.get("mode");

  const [tab, setTab] = useState<WorkspaceTab>(
    initialTabParam === "vaults" || initialTabParam === "veto" || initialTabParam === "create"
      ? initialTabParam
      : "vaults",
  );
  const [mode, setMode] = useState<ExecutionMode>(
    initialModeParam === "live" ? "live" : "sandbox",
  );

  // Sandbox state
  const [sandbox, setSandbox] = useState<SandboxState>(() => createInitialSandboxState());
  const [vetoTargetId, setVetoTargetId] = useState<bigint | null>(null);

  // Live QoreChain Diana Testnet state
  const [providers, setProviders] = useState<DiscoveredProvider[]>([]);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [activeProvider, setActiveProvider] = useState<EIP1193Provider | null>(null);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [balanceWei, setBalanceWei] = useState<bigint | null>(null);
  const [pqcStatus, setPqcStatus] = useState<AccountPqcStatus | null>(null);
  const [evmWindow, setEvmWindow] = useState<EvmWindow | null>(null);
  const [qorexNativeDetected, setQorexNativeDetected] = useState(false);
  const [contractAddress, setContractAddress] = useState<string>(DEFAULT_CONTRACT_ADDRESS);
  const [liveVaults, setLiveVaults] = useState<VaultRecord[]>([]);
  const [liveVetoVaults, setLiveVetoVaults] = useState<VaultRecord[]>([]);
  const [lastLiveHybridTx, setLastLiveHybridTx] = useState<string | null>(null);

  // Async flags & banner
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOpeningWindow, setIsOpeningWindow] = useState(false);
  const [isDeployingContract, setIsDeployingContract] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyVaultId, setBusyVaultId] = useState<bigint | null>(null);
  const [isLoadingVaults, setIsLoadingVaults] = useState(false);
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  // Hydrate persisted sandbox state, stored contract address, and EIP-6963 wallets
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setSandbox(loadSandboxState());
      setQorexNativeDetected(isQorexNativeAvailable());
      if (!DEFAULT_CONTRACT_ADDRESS && typeof window !== "undefined") {
        const saved = window.localStorage.getItem(CONTRACT_STORAGE_KEY);
        if (saved && isAddress(saved)) setContractAddress(saved);
      }
    });
    discoverEip6963Providers()
      .then((found) => {
        if (active) setProviders(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistSandbox = useCallback((next: SandboxState) => {
    setSandbox(next);
    saveSandboxState(next);
  }, []);

  const mapOnChainVault = useCallback(
    (v: {
      id: bigint;
      owner: Address;
      beneficiary: Address;
      amount: bigint;
      mode: number;
      status: number;
      createdAt: bigint;
      unlockTime: bigint;
      heartbeatInterval: bigint;
      lastHeartbeat: bigint;
      noteHash: Hex;
      vetoPubkeyHash: Hex;
      ownerPossessionProven: boolean;
      strictPoP: boolean;
      vetoNonce: bigint;
    }): VaultRecord => ({
      id: v.id,
      owner: v.owner,
      beneficiary: v.beneficiary,
      amount: v.amount,
      mode: MODE_NAMES[Number(v.mode)] ?? "TIMELOCK",
      status: STATUS_NAMES[Number(v.status)] ?? "ACTIVE",
      createdAt: Number(v.createdAt),
      unlockTime: Number(v.unlockTime),
      heartbeatInterval: Number(v.heartbeatInterval),
      lastHeartbeat: Number(v.lastHeartbeat),
      noteHash: v.noteHash,
      vetoPubkeyHash: v.vetoPubkeyHash,
      ownerPossessionProven: v.ownerPossessionProven,
      strictPoP: v.strictPoP,
      vetoNonce: v.vetoNonce,
    }),
    [],
  );

  const refreshPublicVetoVaults = useCallback(
    async (cAddr: string) => {
      if (!cAddr || !isAddress(cAddr)) {
        setLiveVetoVaults([]);
        return;
      }
      try {
        const publicClient = createDianaPublicClient();
        const total = await publicClient.readContract({
          address: cAddr as Address,
          abi: brankassVaultAbi,
          functionName: "vaultCount",
        });
        if (total <= BigInt(0)) {
          setLiveVetoVaults([]);
          return;
        }
        const maxScan = BigInt(25);
        const start = total > maxScan ? total - maxScan + BigInt(1) : BigInt(1);
        const ids: bigint[] = [];
        for (let i = total; i >= start; i -= BigInt(1)) {
          ids.push(i);
        }
        const fetched = await Promise.all(
          ids.map((id) =>
            publicClient.readContract({
              address: cAddr as Address,
              abi: brankassVaultAbi,
              functionName: "getVault",
              args: [id],
            }),
          ),
        );
        setLiveVetoVaults(fetched.filter((v) => v.id > BigInt(0)).map(mapOnChainVault));
      } catch {
        setLiveVetoVaults([]);
      }
    },
    [mapOnChainVault],
  );

  const handleLookupLiveVault = useCallback(
    async (vaultId: bigint): Promise<VaultRecord | null> => {
      if (!contractAddress || !isAddress(contractAddress) || vaultId <= BigInt(0)) {
        return null;
      }
      const publicClient = createDianaPublicClient();
      const raw = await publicClient.readContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "getVault",
        args: [vaultId],
      });
      if (raw.id === BigInt(0)) return null;
      const record = mapOnChainVault(raw);
      setLiveVetoVaults((prev) => {
        const filtered = prev.filter((item) => item.id !== record.id);
        return [record, ...filtered];
      });
      return record;
    },
    [contractAddress, mapOnChainVault],
  );

  const refreshLiveState = useCallback(
    async (addr: Address, cAddr: string) => {
      setIsRefreshing(true);
      try {
        const publicClient = createDianaPublicClient();
        const [bal, pqc, win] = await Promise.all([
          publicClient.getBalance({ address: addr }).catch(() => null),
          fetchAccountPqcStatus(addr),
          fetchLiveEvmWindow(addr),
          refreshPublicVetoVaults(cAddr),
        ]);
        setBalanceWei(bal);
        setPqcStatus(pqc);
        setEvmWindow(win);

        if (cAddr && isAddress(cAddr)) {
          setIsLoadingVaults(true);
          try {
            const [ownedIds, beneficiaryIds] = await Promise.all([
              publicClient.readContract({
                address: cAddr as Address,
                abi: brankassVaultAbi,
                functionName: "getOwnerVaults",
                args: [addr],
              }),
              publicClient.readContract({
                address: cAddr as Address,
                abi: brankassVaultAbi,
                functionName: "getBeneficiaryVaults",
                args: [addr],
              }),
            ]);

            const uniqueIds = Array.from(
              new Set([...ownedIds, ...beneficiaryIds].map((id) => id.toString())),
            )
              .map((s) => BigInt(s))
              .sort((a, b) => Number(b - a));

            const fetched = await Promise.all(
              uniqueIds.map((id) =>
                publicClient.readContract({
                  address: cAddr as Address,
                  abi: brankassVaultAbi,
                  functionName: "getVault",
                  args: [id],
                }),
              ),
            );

            setLiveVaults(fetched.map(mapOnChainVault));
          } catch {
            setLiveVaults([]);
          } finally {
            setIsLoadingVaults(false);
          }
        } else {
          setLiveVaults([]);
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [mapOnChainVault, refreshPublicVetoVaults],
  );

  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (walletAddress) {
        void refreshLiveState(walletAddress, contractAddress);
      } else {
        void refreshPublicVetoVaults(contractAddress);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, walletAddress, contractAddress, refreshLiveState, refreshPublicVetoVaults]);

  async function handleConnectProvider(item: DiscoveredProvider) {
    setBanner(null);
    try {
      const accounts = (await item.provider.request({
        method: "eth_requestAccounts",
      })) as Address[];
      if (!accounts || accounts.length === 0) {
        setBanner({ kind: "error", text: "No EVM account returned by wallet." });
        return;
      }

      const rawChain = (await item.provider.request({
        method: "eth_chainId",
      })) as string;
      const numericChain = Number.parseInt(rawChain, 16);

      setActiveProvider(item.provider);
      setWalletName(item.name);
      setWalletAddress(accounts[0]);
      setChainId(numericChain);
      setWalletModalOpen(false);
      setMode("live");

      if (numericChain !== DIANA_CHAIN_ID) {
        try {
          await ensureDianaNetwork(item.provider);
          setChainId(DIANA_CHAIN_ID);
        } catch {
          setBanner({
            kind: "info",
            text: `Connected ${shortenAddress(accounts[0])}. Switch your wallet to QoreChain Diana Testnet (Chain ID 9800).`,
          });
        }
      } else {
        setBanner({
          kind: "success",
          text: `Connected ${item.name} (${shortenAddress(accounts[0])}) on Diana Testnet.`,
        });
      }
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    }
  }

  async function handleSwitchNetwork() {
    if (!activeProvider) return;
    setBanner(null);
    try {
      await ensureDianaNetwork(activeProvider);
      setChainId(DIANA_CHAIN_ID);
      if (walletAddress) {
        await refreshLiveState(walletAddress, contractAddress);
      }
      setBanner({ kind: "success", text: "Switched wallet to QoreChain Diana Testnet (9800)." });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    }
  }

  async function handleHybridCheckIn() {
    if (!walletAddress) return;
    setBanner(null);
    setIsOpeningWindow(true);
    try {
      const res = await sendHybridCheckInViaQorex({
        evmAddress: walletAddress,
      });
      setLastLiveHybridTx(res.txHash);
      setBanner({
        kind: "success",
        text: "Hybrid-signed MsgSend (secp256k1 + ML-DSA-87) confirmed on QoreChain Diana!",
        txHash: res.txHash,
      });
      window.setTimeout(() => {
        refreshLiveState(walletAddress, contractAddress);
      }, 3000);
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setIsOpeningWindow(false);
    }
  }

  async function handleDeployContract() {
    if (!activeProvider || !walletAddress) {
      setBanner({ kind: "error", text: "Connect QoreX (Coin-60 account) first." });
      return;
    }
    setBanner(null);
    setIsDeployingContract(true);
    try {
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.deployContract({
        abi: brankassVaultAbi,
        bytecode: brankassVaultBytecode,
        args: [],
      });
      setBanner({
        kind: "info",
        text: "BrankassVault deployment submitted. Waiting for Diana Testnet confirmation…",
        txHash,
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      if (!receipt.contractAddress) {
        throw new Error("Deployment receipt did not include a contract address.");
      }
      handleContractAddressChange(receipt.contractAddress);
      await refreshLiveState(walletAddress, receipt.contractAddress);
      setBanner({
        kind: "success",
        text: `BrankassVault deployed at ${receipt.contractAddress} (block #${receipt.blockNumber.toString()}).`,
        txHash,
      });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setIsDeployingContract(false);
    }
  }

  function handleContractAddressChange(addr: string) {
    setContractAddress(addr);
    if (typeof window !== "undefined") {
      if (addr && isAddress(addr)) {
        window.localStorage.setItem(CONTRACT_STORAGE_KEY, addr);
      } else {
        window.localStorage.removeItem(CONTRACT_STORAGE_KEY);
      }
    }
  }

  // ---- CREATE VAULT ----
  async function handleCreateVault(payload: CreateVaultPayload) {
    setBanner(null);
    setIsSubmitting(true);
    try {
      if (mode === "sandbox") {
        const now = Math.floor(Date.now() / 1000);
        const nextId =
          sandbox.vaults.reduce((m, v) => (v.id > m ? v.id : m), BigInt(0)) + BigInt(1);
        const txHash = randomSandboxTxHash();
        const newVault: VaultRecord = {
          id: nextId,
          owner: SANDBOX_OWNER,
          beneficiary: payload.beneficiary,
          amount: payload.amountWei,
          mode: payload.mode,
          status: "ACTIVE",
          createdAt: now,
          unlockTime: payload.mode === "TIMELOCK" ? now + payload.durationSeconds : 0,
          heartbeatInterval: payload.mode === "DEADMAN" ? payload.durationSeconds : 0,
          lastHeartbeat: payload.mode === "DEADMAN" ? now : 0,
          noteHash: payload.noteHash,
          vetoPubkeyHash: payload.vetoPubkeyHash,
          ownerPossessionProven: true,
          strictPoP: payload.strictPoP,
          vetoNonce: BigInt(0),
          label: payload.label,
          txHash,
        };
        persistSandbox({
          ...sandbox,
          vaults: [newVault, ...sandbox.vaults],
        });
        setBanner({
          kind: "success",
          text: `Vault #${nextId.toString()} created in Sandbox (${payload.mode === "DEADMAN" ? "Dead Man's Switch" : "Time-Lock"}).`,
        });
        setTab("vaults");
        return;
      }

      // Live Diana Testnet write
      if (!activeProvider || !walletAddress) {
        setBanner({ kind: "error", text: "Connect QoreX (Coin-60 account) first." });
        return;
      }
      if (!contractAddress || !isAddress(contractAddress)) {
        setBanner({
          kind: "error",
          text: "Set your deployed BrankassVault contract address in the readiness panel first.",
        });
        return;
      }

      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const modeEnum = payload.mode === "TIMELOCK" ? 0 : 1;

      const txHash = await walletClient.writeContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "createVault",
        args: [
          payload.beneficiary,
          modeEnum,
          BigInt(payload.durationSeconds),
          payload.noteHash,
          payload.vetoPubkeyHash,
          payload.strictPoP,
        ],
        value: payload.amountWei,
      });

      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress, contractAddress);
      setBanner({
        kind: "success",
        text: "Vault deployed on QoreChain Diana Testnet and verified on-chain via 0x…0a02.",
        txHash,
      });
      setTab("vaults");
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setIsSubmitting(false);
    }
  }

  // ---- HEARTBEAT ----
  async function handleHeartbeat(vaultId: bigint) {
    setBanner(null);
    setBusyVaultId(vaultId);
    try {
      if (mode === "sandbox") {
        const now = Math.floor(Date.now() / 1000);
        persistSandbox({
          ...sandbox,
          vaults: sandbox.vaults.map((v) =>
            v.id === vaultId ? { ...v, lastHeartbeat: now } : v,
          ),
        });
        setBanner({
          kind: "success",
          text: `Heartbeat recorded for Vault #${vaultId.toString()}. Inactivity countdown reset.`,
        });
        return;
      }

      if (!activeProvider || !walletAddress || !isAddress(contractAddress)) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "heartbeat",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress, contractAddress);
      setBanner({
        kind: "success",
        text: `On-chain heartbeat confirmed for Vault #${vaultId.toString()}.`,
        txHash,
      });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setBusyVaultId(null);
    }
  }

  // ---- CLAIM ----
  async function handleClaim(vaultId: bigint) {
    setBanner(null);
    setBusyVaultId(vaultId);
    try {
      if (mode === "sandbox") {
        persistSandbox({
          ...sandbox,
          vaults: sandbox.vaults.map((v) =>
            v.id === vaultId ? { ...v, status: "CLAIMED", amount: BigInt(0) } : v,
          ),
        });
        setBanner({
          kind: "success",
          text: `Vault #${vaultId.toString()} funds claimed by beneficiary in Sandbox.`,
        });
        return;
      }

      if (!activeProvider || !walletAddress || !isAddress(contractAddress)) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "claim",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress, contractAddress);
      setBanner({
        kind: "success",
        text: `Vault #${vaultId.toString()} claimed on QoreChain Diana Testnet.`,
        txHash,
      });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setBusyVaultId(null);
    }
  }

  // ---- CANCEL ----
  async function handleCancel(vaultId: bigint) {
    setBanner(null);
    setBusyVaultId(vaultId);
    try {
      if (mode === "sandbox") {
        persistSandbox({
          ...sandbox,
          vaults: sandbox.vaults.map((v) =>
            v.id === vaultId ? { ...v, status: "CANCELLED", amount: BigInt(0) } : v,
          ),
        });
        setBanner({
          kind: "success",
          text: `Vault #${vaultId.toString()} cancelled and refunded to owner in Sandbox.`,
        });
        return;
      }

      if (!activeProvider || !walletAddress || !isAddress(contractAddress)) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "ownerCancel",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress, contractAddress);
      setBanner({
        kind: "success",
        text: `Vault #${vaultId.toString()} cancelled and refunded on Diana Testnet.`,
        txHash,
      });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setBusyVaultId(null);
    }
  }

  // ---- SANDBOX DEMO FAST-FORWARD ----
  function handleFastForwardSandbox(vaultId: bigint) {
    const past = Math.floor(Date.now() / 1000) - 5;
    persistSandbox({
      ...sandbox,
      vaults: sandbox.vaults.map((v) => {
        if (v.id !== vaultId) return v;
        if (v.mode === "TIMELOCK") return { ...v, unlockTime: past };
        return { ...v, lastHeartbeat: past - v.heartbeatInterval };
      }),
    });
    setBanner({
      kind: "info",
      text: `Demo timer expired for Vault #${vaultId.toString()}. Beneficiary can now claim.`,
    });
  }

  // ---- QUANTUM EMERGENCY VETO (ML-DSA-87 -> 0x...0a01) ----
  async function handleExecuteVeto(
    payload: VetoExecutionPayload,
  ): Promise<{ txHash: Hex } | null> {
    setBanner(null);
    setIsSubmitting(true);
    try {
      if (mode === "sandbox") {
        const target = sandbox.vaults.find((v) => v.id === payload.vaultId);
        if (!target) {
          setBanner({ kind: "error", text: "Vault not found in Sandbox." });
          return null;
        }
        const check = verifySandboxEmergencyVeto({
          vault: target,
          pubkeyHex: payload.pubkeyHex,
          signatureHex: payload.signatureHex,
          recoveryAddress: payload.recoveryAddress,
        });
        if (!check.ok) {
          setBanner({ kind: "error", text: check.error });
          return null;
        }
        const txHash = randomSandboxTxHash();
        persistSandbox({
          ...sandbox,
          vaults: sandbox.vaults.map((v) =>
            v.id === payload.vaultId
              ? {
                  ...v,
                  status: "VETOED",
                  amount: BigInt(0),
                  vetoNonce: v.vetoNonce + BigInt(1),
                  txHash,
                }
              : v,
          ),
        });
        setBanner({
          kind: "success",
          text: `ML-DSA-87 signature verified! Vault #${payload.vaultId.toString()} rescued to ${shortenAddress(payload.recoveryAddress)}.`,
        });
        return { txHash };
      }

      if (!activeProvider || !walletAddress) {
        setBanner({ kind: "error", text: "Connect QoreX to broadcast the on-chain veto." });
        return null;
      }
      if (!contractAddress || !isAddress(contractAddress)) {
        setBanner({ kind: "error", text: "Set your deployed contract address first." });
        return null;
      }

      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress as Address,
        abi: brankassVaultAbi,
        functionName: "quantumEmergencyVeto",
        args: [
          payload.vaultId,
          payload.pubkeyHex,
          payload.signatureHex,
          payload.recoveryAddress,
        ],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress, contractAddress);
      setBanner({
        kind: "success",
        text: `On-chain ML-DSA-87 Emergency Veto verified by precompile 0x…0a01! Funds rescued.`,
        txHash,
      });
      return { txHash };
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetSandbox() {
    const fresh = createInitialSandboxState();
    persistSandbox(fresh);
    setBanner({ kind: "info", text: "Sandbox reset to initial demonstration vaults." });
  }

  const displayedVaults = mode === "sandbox" ? sandbox.vaults : liveVaults;
  const activeAddress = mode === "sandbox" ? SANDBOX_OWNER : walletAddress;

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#151615] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#151615]/8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <Link
            href="/"
            className="font-serif italic text-[28px] leading-none tracking-tight text-[#151615] whitespace-nowrap shrink-0"
          >
            brankass
          </Link>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#696C64]">
            <button
              type="button"
              onClick={() => setTab("vaults")}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === "vaults"
                  ? "text-[#151615] underline underline-offset-8 decoration-[#FA7F62] decoration-2"
                  : "hover:text-[#151615]"
              }`}
            >
              Active Vaults
            </button>
            <button
              type="button"
              onClick={() => setTab("create")}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === "create"
                  ? "text-[#151615] underline underline-offset-8 decoration-[#FA7F62] decoration-2"
                  : "hover:text-[#151615]"
              }`}
            >
              Create Vault
            </button>
            <button
              type="button"
              onClick={() => setTab("veto")}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === "veto"
                  ? "text-[#151615] underline underline-offset-8 decoration-[#FA7F62] decoration-2"
                  : "hover:text-[#151615]"
              }`}
            >
              Emergency Veto
            </button>
          </nav>

          {/* Zone 3: Single Primary Wallet Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                discoverEip6963Providers().then(setProviders).catch(() => {});
                setWalletModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2C3426] text-[#FAF9F5] text-xs font-medium hover:bg-[#1f261b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5 text-[#FA7F62]" />
              <span className="font-mono">
                {walletAddress ? shortenAddress(walletAddress, 6, 4) : "Connect QoreX"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Workspace Toolbar: Heading + Mode Switcher + Mobile Tab Switcher */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-[#151615]">
              Quantum vault{" "}
              <span className="font-serif italic font-normal text-[34px] sm:text-[42px]">
                workspace
              </span>
            </h1>
            <p className="mt-1 text-sm text-[#696C64]">
              Manage time-locks, inheritance heartbeats, and on-chain ML-DSA-87 emergency
              rescues.
            </p>
          </div>

          {/* Segmented Execution Mode Switcher (Sandbox vs Live Diana Testnet) */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFF2E9] self-start">
            <button
              type="button"
              onClick={() => {
                setMode("sandbox");
                setBanner(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === "sandbox"
                  ? "bg-white text-[#151615] shadow-xs"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              Interactive Sandbox
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("live");
                setBanner(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === "live"
                  ? "bg-white text-[#151615] shadow-xs"
                  : "text-[#696C64] hover:text-[#151615]"
              }`}
            >
              Live Diana Testnet
            </button>
          </div>
        </div>

        {/* Mobile Tab Selector */}
        <div className="flex md:hidden items-center gap-1 p-1 rounded-xl bg-[#EFF2E9]">
          {(
            [
              { id: "vaults", label: "Active Vaults" },
              { id: "create", label: "Create Vault" },
              { id: "veto", label: "Emergency Veto" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? "bg-white text-[#151615] shadow-xs"
                  : "text-[#696C64]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Action Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 border flex items-start justify-between gap-3 text-xs ${
              banner.kind === "error"
                ? "bg-[#FEF2F2] border-[#DC2626]/25 text-[#991B1B]"
                : banner.kind === "success"
                  ? "bg-[#EFF2E9] border-[#16A34A]/25 text-[#151615]"
                  : "bg-[#F8E6DD]/70 border-[#FA7F62]/30 text-[#151615]"
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {banner.kind === "error" ? (
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <p className="font-medium leading-relaxed">{banner.text}</p>
                {banner.txHash && mode === "live" && (
                  <a
                    href={txExplorerUrl(banner.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono underline underline-offset-2"
                  >
                    <span>{shortenAddress(banner.txHash, 14, 10)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="text-[#696C64] hover:text-[#151615] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quantum Readiness & EVM Authorisation Window Panel */}
        <QuantumReadinessPanel
          mode={mode}
          walletAddress={walletAddress}
          walletName={walletName}
          chainId={chainId}
          balanceWei={balanceWei}
          pqcStatus={pqcStatus}
          evmWindow={evmWindow}
          contractAddress={contractAddress}
          onContractAddressChange={handleContractAddressChange}
          lastHybridTxHash={
            mode === "sandbox" ? sandbox.lastHybridTxHash : lastLiveHybridTx
          }
          isRefreshing={isRefreshing}
          isOpeningWindow={isOpeningWindow}
          isDeployingContract={isDeployingContract}
          qorexNativeDetected={qorexNativeDetected}
          onRefresh={() => {
            if (walletAddress) refreshLiveState(walletAddress, contractAddress);
          }}
          onSwitchNetwork={handleSwitchNetwork}
          onHybridCheckIn={handleHybridCheckIn}
          onDeployContract={handleDeployContract}
          onResetSandbox={handleResetSandbox}
          onConnectWallet={() => {
            discoverEip6963Providers().then(setProviders).catch(() => {});
            setWalletModalOpen(true);
          }}
        />

        {/* Active View Content */}
        {tab === "vaults" && (
          <VaultList
            mode={mode}
            vaults={displayedVaults}
            activeAddress={activeAddress}
            busyVaultId={busyVaultId}
            isLoading={mode === "live" && isLoadingVaults}
            onHeartbeat={handleHeartbeat}
            onClaim={handleClaim}
            onCancel={handleCancel}
            onFastForward={mode === "sandbox" ? handleFastForwardSandbox : undefined}
            onSelectForVeto={(id) => {
              setVetoTargetId(id);
              setTab("veto");
            }}
            onNavigateCreate={() => setTab("create")}
          />
        )}

        {tab === "create" && (
          <CreateVaultForm
            mode={mode}
            activeAddress={activeAddress}
            isSubmitting={isSubmitting}
            onSubmit={handleCreateVault}
          />
        )}

        {tab === "veto" && (
          <EmergencyVetoPanel
            mode={mode}
            vaults={mode === "sandbox" ? sandbox.vaults : liveVetoVaults}
            initialVaultId={vetoTargetId}
            contractAddress={(isAddress(contractAddress) ? contractAddress : "") as Address | ""}
            walletAddress={walletAddress}
            sandboxDemoKey={sandbox.demoVetoKey}
            isSubmitting={isSubmitting}
            onLookupVault={mode === "live" ? handleLookupLiveVault : undefined}
            onExecuteVeto={handleExecuteVeto}
          />
        )}
      </main>

      {/* Quiet Workspace Footer */}
      <footer className="border-t border-[#151615]/8 py-6">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#696C64]">
          <span>
            Brankass · MIT License · Native QoreChain EVM Precompiles (0x…0a01 &amp; 0x…0a02)
          </span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-[#151615] transition-colors">
              Landing
            </Link>
            <a
              href="https://explore.qore.network"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#151615] transition-colors"
            >
              Diana Explorer
            </a>
          </div>
        </div>
      </footer>

      {/* EIP-6963 Wallet Discovery Modal */}
      {walletModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#151615]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setWalletModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#FAF9F5] border border-[#151615]/10 p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#151615]">
                  Connect QoreChain wallet
                </h2>
                <p className="mt-0.5 text-xs text-[#696C64]">
                  Discovered via EIP-6963 · Use a Coin-60 Ethereum account in QoreX
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close wallet dialog"
                className="w-9 h-9 rounded-xl bg-[#EFF2E9] flex items-center justify-center text-[#151615] hover:bg-[#e3e8db] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {providers.length === 0 ? (
              <div className="rounded-xl bg-white border border-[#151615]/10 p-4 text-xs text-[#696C64] space-y-2">
                <p className="font-medium text-[#151615]">No browser wallet detected</p>
                <p>
                  Install the <strong>QoreX</strong> browser extension (and add an Ethereum
                  Coin-60 account), or continue testing immediately in{" "}
                  <strong>Interactive Sandbox</strong> mode.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode("sandbox");
                    setWalletModalOpen(false);
                  }}
                  className="mt-2 px-4 py-2 rounded-xl bg-[#FA7F62] text-[#151615] font-semibold cursor-pointer"
                >
                  Use Interactive Sandbox
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {providers.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleConnectProvider(item)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-[#151615]/10 hover:border-[#FA7F62] transition-colors text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#151615]">{item.name}</div>
                      <div className="text-[11px] font-mono text-[#696C64]">
                        {item.isQoreX ? "Recommended · Native QoreChain PQC" : item.rdns}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#FA7F62]">Connect</span>
                  </button>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-[#696C64] pt-2 border-t border-[#151615]/8">
              Reminder from QoreChain docs: EVM transactions require an{" "}
              <span className="font-mono text-[#151615]">eth_secp256k1</span> (Coin 60)
              account with a registered ML-DSA-87 key and an open EVM authorisation window.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
