"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { EvmWindow } from "@qorechain/evm";
import { type Address, type EIP1193Provider, type Hex } from "viem";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Wallet,
  X,
} from "lucide-react";
import { brankassVaultAbi } from "@/contracts/BrankassVault.artifact";
import {
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  DIANA_CHAIN_ID,
  DIANA_EXPLORER_URL,
  GITHUB_REPO_URL,
  shortenAddress,
  txExplorerUrl,
} from "@/lib/qorechain/config";
import { GitHubMark } from "@/components/landing/JudgeFaqSection";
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
  getVaultDeadline,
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
const ZERO_BYTES32 =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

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
  const [vetoAutoLoadSignal, setVetoAutoLoadSignal] = useState<number>(0);

  // Live QoreChain Diana Testnet state (locked to canonical deployed contract)
  const contractAddress = DEPLOYED_DIANA_CONTRACT_ADDRESS;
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
  const [liveVaults, setLiveVaults] = useState<VaultRecord[]>([]);
  const [liveVetoVaults, setLiveVetoVaults] = useState<VaultRecord[]>([]);
  const [lastLiveHybridTx, setLastLiveHybridTx] = useState<string | null>(null);

  // Async flags & notification banner
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSigningHybrid, setIsSigningHybrid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyVaultId, setBusyVaultId] = useState<bigint | null>(null);
  const [isLoadingVaults, setIsLoadingVaults] = useState(false);
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setSandbox(loadSandboxState());
      setQorexNativeDetected(isQorexNativeAvailable());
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

  const refreshPublicVetoVaults = useCallback(async () => {
    try {
      const publicClient = createDianaPublicClient();
      const total = await publicClient.readContract({
        address: contractAddress,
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
            address: contractAddress,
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
  }, [contractAddress, mapOnChainVault]);

  const handleLookupLiveVault = useCallback(
    async (vaultId: bigint): Promise<VaultRecord | null> => {
      if (vaultId <= BigInt(0)) return null;
      const publicClient = createDianaPublicClient();
      const raw = await publicClient.readContract({
        address: contractAddress,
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
    async (addr: Address) => {
      setIsRefreshing(true);
      try {
        const publicClient = createDianaPublicClient();
        const [bal, pqc, win] = await Promise.all([
          publicClient.getBalance({ address: addr }).catch(() => null),
          fetchAccountPqcStatus(addr),
          fetchLiveEvmWindow(addr),
          refreshPublicVetoVaults(),
        ]);
        setBalanceWei(bal);
        setPqcStatus(pqc);
        setEvmWindow(win);

        setIsLoadingVaults(true);
        try {
          const [ownedIds, beneficiaryIds] = await Promise.all([
            publicClient.readContract({
              address: contractAddress,
              abi: brankassVaultAbi,
              functionName: "getOwnerVaults",
              args: [addr],
            }),
            publicClient.readContract({
              address: contractAddress,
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
                address: contractAddress,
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
      } finally {
        setIsRefreshing(false);
      }
    },
    [contractAddress, mapOnChainVault, refreshPublicVetoVaults],
  );

  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (walletAddress) {
        void refreshLiveState(walletAddress);
      } else {
        void refreshPublicVetoVaults();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, walletAddress, refreshLiveState, refreshPublicVetoVaults]);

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
        await refreshLiveState(walletAddress);
      }
      setBanner({ kind: "success", text: "Switched wallet to QoreChain Diana Testnet (9800)." });
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    }
  }

  async function handleHybridCheckIn() {
    if (!walletAddress) return;
    setBanner(null);
    setIsSigningHybrid(true);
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
        void refreshLiveState(walletAddress);
      }, 3000);
    } catch (err) {
      setBanner({ kind: "error", text: explainQoreChainError(err) });
    } finally {
      setIsSigningHybrid(false);
    }
  }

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
          text: `Vault #${nextId.toString()} created (${payload.mode === "DEADMAN" ? "Dead Man's Switch" : "Time-Lock"}).`,
        });
        setTab("vaults");
        return;
      }

      if (!activeProvider || !walletAddress) {
        setBanner({ kind: "error", text: "Connect QoreX (Coin-60 account) first." });
        return;
      }

      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const modeEnum = payload.mode === "TIMELOCK" ? 0 : 1;

      const txHash = await walletClient.writeContract({
        address: contractAddress,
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
      await refreshLiveState(walletAddress);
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

      if (!activeProvider || !walletAddress) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress,
        abi: brankassVaultAbi,
        functionName: "heartbeat",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress);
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
          text: `Vault #${vaultId.toString()} claimed by beneficiary in Sandbox.`,
        });
        return;
      }

      if (!activeProvider || !walletAddress) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress,
        abi: brankassVaultAbi,
        functionName: "claim",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress);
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

      if (!activeProvider || !walletAddress) return;
      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress,
        abi: brankassVaultAbi,
        functionName: "ownerCancel",
        args: [vaultId],
      });
      await publicClient.waitForTransactionReceipt({ hash: txHash });
      await refreshLiveState(walletAddress);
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
      text: `Timer expired for Vault #${vaultId.toString()}. Beneficiary can now claim.`,
    });
  }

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

      const walletClient = createDianaWalletClient(activeProvider, walletAddress);
      const publicClient = createDianaPublicClient();
      const txHash = await walletClient.writeContract({
        address: contractAddress,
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
      await refreshLiveState(walletAddress);
      setBanner({
        kind: "success",
        text: "On-chain ML-DSA-87 Emergency Veto verified by precompile 0x…0a01! Funds rescued.",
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
    setBanner({ kind: "info", text: "Sandbox reset to 3 demonstration vaults." });
  }

  // ---- 1-CLICK QUICK DEMO SCENARIOS (SANDBOX) ----
  function handleScenarioHeartbeat() {
    const now = Math.floor(Date.now() / 1000);
    let base = sandbox;
    let target = base.vaults.find(
      (v) => v.status === "ACTIVE" && v.mode === "DEADMAN" && getVaultDeadline(v) > now,
    );
    if (!target) {
      base = createInitialSandboxState();
      target = base.vaults.find(
        (v) => v.status === "ACTIVE" && v.mode === "DEADMAN" && getVaultDeadline(v) > now,
      );
    }
    if (target) {
      persistSandbox({
        ...base,
        vaults: base.vaults.map((v) =>
          v.id === target!.id ? { ...v, lastHeartbeat: now } : v,
        ),
      });
      setTab("vaults");
      setBanner({
        kind: "success",
        text: `Heartbeat recorded on Vault #${target.id.toString()} (${target.label ?? "Dead Man's Switch"}). Countdown reset!`,
      });
    }
  }

  function handleScenarioClaim() {
    const now = Math.floor(Date.now() / 1000);
    let base = sandbox;
    let mature = base.vaults.find((v) => v.status === "ACTIVE" && getVaultDeadline(v) <= now);
    if (!mature) {
      const anyActive = base.vaults.find((v) => v.status === "ACTIVE");
      if (!anyActive) {
        base = createInitialSandboxState();
      }
      mature = base.vaults.find((v) => v.status === "ACTIVE");
    }
    if (mature) {
      persistSandbox({
        ...base,
        vaults: base.vaults.map((v) =>
          v.id === mature!.id ? { ...v, status: "CLAIMED", amount: BigInt(0) } : v,
        ),
      });
      setTab("vaults");
      setBanner({
        kind: "success",
        text: `Beneficiary claimed ${mature.label ?? `Vault #${mature.id.toString()}`} after deadline reached.`,
      });
    }
  }

  function handleScenarioVetoDrill() {
    let base = sandbox;
    let armed = base.vaults.find(
      (v) =>
        v.status === "ACTIVE" &&
        v.vetoPubkeyHash.toLowerCase() === base.demoVetoKey.pubkeyKeccakHash.toLowerCase(),
    );
    if (!armed) {
      base = createInitialSandboxState();
      persistSandbox(base);
      armed = base.vaults.find(
        (v) =>
          v.status === "ACTIVE" &&
          v.vetoPubkeyHash.toLowerCase() === base.demoVetoKey.pubkeyKeccakHash.toLowerCase(),
      );
    }
    if (armed) {
      setVetoTargetId(armed.id);
    }
    setVetoAutoLoadSignal((n) => n + 1);
    setTab("veto");
    setBanner({
      kind: "info",
      text: "Q-Day Drill ready: armed vault and 2,592-byte ML-DSA-87 demo keyfile loaded. Click 'Sign with ML-DSA-87 & rescue funds'.",
    });
  }

  const displayedVaults = mode === "sandbox" ? sandbox.vaults : liveVaults;
  const activeAddress = mode === "sandbox" ? SANDBOX_OWNER : walletAddress;
  const totalActiveWei = displayedVaults
    .filter((v) => v.status === "ACTIVE")
    .reduce((acc, v) => acc + v.amount, BigInt(0));
  const activeVaultCount = displayedVaults.filter((v) => v.status === "ACTIVE").length;

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#151615] flex flex-col">
      {/* Classic 3-Zone Brankass Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#151615]/8">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <Link
            href="/"
            className="font-serif italic text-[28px] leading-none tracking-tight text-[#151615] whitespace-nowrap shrink-0"
          >
            brankass
          </Link>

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
            <a
              href={DIANA_EXPLORER_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#696C64] hover:text-[#151615] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="View Brankass source code on GitHub"
              title="Source code on GitHub"
              className="w-9 h-9 rounded-full bg-[#EFECE4]/90 hover:bg-[#EFECE4] text-[#151615] flex items-center justify-center transition-colors shrink-0"
            >
              <GitHubMark className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={() => {
                discoverEip6963Providers().then(setProviders).catch(() => {});
                setWalletModalOpen(true);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                walletAddress
                  ? "bg-[#EFF2E9] text-[#2C3426] border border-[#2C3426]/15 hover:border-[#2C3426]/30"
                  : "bg-[#151615] text-[#FAF9F5] hover:bg-[#2C3426]"
              }`}
            >
              {walletAddress ? (
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
              ) : (
                <Wallet className="w-3.5 h-3.5" />
              )}
              <span className={walletAddress ? "font-mono" : ""}>
                {walletAddress ? shortenAddress(walletAddress, 6, 4) : "Connect QoreX"}
              </span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Tab Strip */}
        <div className="md:hidden border-t border-[#151615]/6 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              ["vaults", "Active Vaults"],
              ["create", "Create Vault"],
              ["veto", "Emergency Veto"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === key
                  ? "bg-[#151615] text-[#FAF9F5]"
                  : "bg-[#EFECE4] text-[#696C64]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Clean Workspace Title & Mode Switcher */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#151615]">
              Quantum vault{" "}
              <span className="font-serif italic font-normal text-[28px] sm:text-[34px] text-[#2C3426]">
                workspace
              </span>
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-[#696C64]">
              Manage time-locks, inheritance heartbeats, and on-chain ML-DSA-87 emergency rescues.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {/* High-Contrast Segmented Mode Pill */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFECE4] border border-[#151615]/8">
              <button
                type="button"
                onClick={() => {
                  setMode("sandbox");
                  setBanner(null);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mode === "sandbox"
                    ? "bg-[#2C3426] text-[#FAF9F5] shadow-xs"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                Instant Sandbox
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("live");
                  setBanner(null);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mode === "live"
                    ? "bg-[#2C3426] text-[#FAF9F5] shadow-xs"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                Live Diana (9800)
              </button>
            </div>

            {mode === "sandbox" ? (
              <button
                type="button"
                onClick={handleResetSandbox}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#151615]/10 text-xs font-medium text-[#151615] hover:border-[#FA7F62] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (walletAddress) {
                    void refreshLiveState(walletAddress);
                  } else {
                    void refreshPublicVetoVaults();
                  }
                }}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#151615]/10 text-xs font-medium text-[#151615] hover:border-[#FA7F62] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`rounded-2xl px-4 py-3 border flex items-start justify-between gap-3 text-xs ${
              banner.kind === "error"
                ? "bg-[#FEF2F2] border-[#DC2626]/25 text-[#991B1B]"
                : banner.kind === "success"
                  ? "bg-[#EFF2E9] border-[#16A34A]/25 text-[#151615]"
                  : "bg-[#F8E6DD]/75 border-[#FA7F62]/35 text-[#151615]"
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

        {/* Bento 3-Card Console */}
        <QuantumReadinessPanel
          mode={mode}
          activeTab={tab}
          totalActiveWei={totalActiveWei}
          activeVaultCount={activeVaultCount}
          totalVaultCount={displayedVaults.length}
          walletAddress={walletAddress}
          walletName={walletName}
          chainId={chainId}
          balanceWei={balanceWei}
          pqcStatus={pqcStatus}
          evmWindow={evmWindow}
          lastHybridTxHash={mode === "sandbox" ? sandbox.lastHybridTxHash : lastLiveHybridTx}
          isSigningHybrid={isSigningHybrid}
          qorexNativeDetected={qorexNativeDetected}
          onNavigateTab={setTab}
          onSwitchNetwork={handleSwitchNetwork}
          onHybridCheckIn={handleHybridCheckIn}
          onConnectWallet={() => {
            discoverEip6963Providers().then(setProviders).catch(() => {});
            setWalletModalOpen(true);
          }}
          onScenarioHeartbeat={handleScenarioHeartbeat}
          onScenarioClaim={handleScenarioClaim}
          onScenarioVetoDrill={handleScenarioVetoDrill}
        />

        {/* Active Tab View */}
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
            ownerPossessionProven={
              mode === "sandbox" ? true : Boolean(pqcStatus?.possessionProven)
            }
            isSubmitting={isSubmitting}
            onSubmit={handleCreateVault}
          />
        )}

        {tab === "veto" && (
          <EmergencyVetoPanel
            mode={mode}
            vaults={mode === "sandbox" ? sandbox.vaults : liveVetoVaults}
            initialVaultId={vetoTargetId}
            autoLoadDemoSignal={vetoAutoLoadSignal}
            contractAddress={contractAddress}
            walletAddress={walletAddress}
            sandboxDemoKey={sandbox.demoVetoKey}
            isSubmitting={isSubmitting}
            onLookupVault={mode === "live" ? handleLookupLiveVault : undefined}
            onExecuteVeto={handleExecuteVeto}
          />
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#151615]/8 py-5 mt-8">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#696C64]">
          <span>
            Brankass · MIT License · Native QoreChain EVM Precompiles (0x…0a01 &amp; 0x…0a02)
          </span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-[#151615] transition-colors">
              Overview
            </Link>
            <a
              href={DIANA_EXPLORER_URL}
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
                  Discovered via EIP-6963 · Select a Coin-60 Ethereum account in QoreX
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close wallet dialog"
                className="w-9 h-9 rounded-full bg-[#EFF2E9] flex items-center justify-center text-[#151615] hover:bg-[#e3e8db] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {providers.length === 0 ? (
              <div className="rounded-xl bg-white border border-[#151615]/10 p-4 text-xs text-[#696C64] space-y-2">
                <p className="font-medium text-[#151615]">No browser wallet detected</p>
                <p>
                  Install the <strong>QoreX</strong> browser extension (with an Ethereum Coin-60
                  account), or explore immediately in <strong>Instant Sandbox</strong> mode.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode("sandbox");
                    setWalletModalOpen(false);
                  }}
                  className="mt-2 px-4 py-2 rounded-full bg-[#FA7F62] text-[#151615] font-semibold cursor-pointer"
                >
                  Use Instant Sandbox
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
              EVM writes require an <span className="font-mono text-[#151615]">eth_secp256k1</span>{" "}
              (Coin 60) account with a registered ML-DSA-87 key and an active EVM window.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
