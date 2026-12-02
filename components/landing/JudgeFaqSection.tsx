"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Copy, ExternalLink, PlayCircle, Terminal } from "lucide-react";
import {
  DEMO_VIDEO_URL,
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  GITHUB_REPO_URL,
  addressExplorerUrl,
  shortenAddress,
} from "@/lib/qorechain/config";

type FaqCategory = "all" | "overview" | "crypto" | "judges";

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, "all">;
  question: string;
  answer: string;
  command?: string;
  meta?: string;
}

function renderFormattedText(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded-md bg-[#EFECE4] border border-[#151615]/8 font-mono text-[12.5px] text-[#151615]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-is-brankass",
    category: "overview",
    question: "What is Brankass, and what problem does it solve?",
    answer:
      "Brankass is a zero-backend, self-custodial post-quantum vault built on QoreChain Diana Testnet (`Chain ID 9800`). Long-horizon crypto custody faces two unsolved failure modes: losing access or passing away (locking funds forever) and Q-Day (a quantum attacker breaking classical `secp256k1` while assets are locked). Brankass solves both in a single immutable Solidity contract by combining Time-Lock savings, Dead Man's Switch inheritance, and on-chain FIPS-204 `ML-DSA-87` emergency rescue.",
    meta: "Track: Quantum Pass · Immutable Contract",
  },
  {
    id: "how-vault-modes-work",
    category: "overview",
    question: "How do Time-Lock and Dead Man's Switch vaults work?",
    answer:
      "A Time-Lock vault locks native `QOR` until a fixed maturity timestamp, after which the designated beneficiary can call `claim(vaultId)`. A Dead Man's Switch vault adds a recurring liveness window: as long as the owner periodically calls `heartbeat(vaultId)`, the unlock timer resets. If the owner stops checking in and the window expires, the beneficiary can claim the vault on-chain without any centralized trustee, lawyer, or off-chain keeper.",
    meta: "createVault() · heartbeat() · claim()",
  },
  {
    id: "how-emergency-veto-works",
    category: "crypto",
    question: "How does the ML-DSA-87 Emergency Veto protect against Q-Day?",
    answer:
      "When creating a vault, your browser generates a 2,592-byte FIPS-204 `ML-DSA-87` keypair locally via `@qorechain/pqc` and commits only its 32-byte `keccak256` hash on-chain. If your EVM `secp256k1` key is ever compromised while funds are locked, you (or any unrelated third-party relayer wallet) can submit a 4,627-byte `ML-DSA-87` signature over a domain-separated 153-byte payload (`BRANKASS_VETO_V1 || chainId || contract || vaultId || vetoNonce || recoveryAddress`). The contract verifies it inside precompile `0x…0a01` and sweeps the QOR to your fresh recovery address.",
    meta: "2,592B pubkey · 4,627B sig · 153B domain-separated payload",
  },
  {
    id: "qorechain-precompiles",
    category: "crypto",
    question: "How does Brankass use QoreChain's native EVM precompiles?",
    answer:
      "`contracts/BrankassVault.sol` calls both native QoreChain EVM precompiles directly. First, `createVault()` queries `0x0000000000000000000000000000000000000a02` (`pqcKeyStatus`) to enforce that the vault owner has a registered FIPS-204 `ML-DSA-87` key and Proof of Possession (`strictPoP`). Second, `quantumEmergencyVeto()` calls `0x0000000000000000000000000000000000000a01` (`pqcVerify`) to verify the 4,627-byte `ML-DSA-87` signature on-chain (~84k precompile gas; `302,768` total measured tx gas on Diana Testnet).",
    meta: "Precompiles 0x…0a01 & 0x…0a02",
  },
  {
    id: "evm-access-window",
    category: "crypto",
    question: "Why does QoreX ask me to open an 'EVM access window' in Live Diana mode?",
    answer:
      "Ordinary EVM transactions only use classical `secp256k1` signatures, so QoreChain keeps EVM execution locked by default for post-quantum accounts. To send live transactions on Diana, open the QoreX extension, go to `EVM access window`, switch `What the window admits` from `QOR transfers only` to `Any contract`, set short block, transaction, and QOR caps (for example `300` blocks, `5` txs, `5 QOR`), approve the Hybrid signature, and close the window when finished.",
    meta: "QoreX Extension · Hybrid Security Guardrail",
  },
  {
    id: "sandbox-vs-live",
    category: "judges",
    question: "What is the difference between Instant Sandbox and Live Diana (9800)?",
    answer:
      "Instant Sandbox simulates Diana Testnet state in your browser's `localStorage` while still running real client-side FIPS-204 `ML-DSA-87` key generation, `SHAKE-256` note hashing, and 4,627-byte signature verification via `@qorechain/pqc`, so judges can test every flow in 30 seconds with zero faucet delay. Live Diana (`9800`) connects via QoreX Wallet directly to the immutable `BrankassVault` contract deployed at `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`.",
    meta: "Zero-friction judge testing + Live testnet contract",
  },
  {
    id: "zero-backend-privacy",
    category: "crypto",
    question: "Is there any backend server, custodial key, or off-chain signer?",
    answer:
      "No. Brankass has zero backend servers, zero databases, and zero API keys. It is a static Next.js frontend talking directly to QoreChain Diana RPC/REST and the immutable Solidity contract. Optional recovery notes are hashed locally with `SHAKE-256` so plaintext never leaves your browser, and `ML-DSA-87` veto private keys exist only inside the offline `.json` keyfile you download.",
    meta: "100% client-side · SHAKE-256 note commitment",
  },
  {
    id: "how-judges-verify",
    category: "judges",
    question: "How can a judge independently verify all on-chain claims?",
    answer:
      "Clone the GitHub repository and run `bash scripts/verify.sh` (uses only Python 3 stdlib, no `npm install` required). It checks 14 live claims against `api-testnet.qore.host`, `evm-testnet.qore.host`, the deployed `BrankassVault` bytecode, and live transaction receipts for `createVault`, `heartbeat`, `claim`, and `quantumEmergencyVeto`. Full transaction hashes and threat assumptions are documented in `PROOF.md`, `THREAT_MODEL.md`, and `LIMITS.md`.",
    command: "bash scripts/verify.sh",
    meta: "14/14 live on-chain checks · zero npm install",
  },
  {
    id: "limits-and-scope",
    category: "judges",
    question: "What are the current limitations and audit status?",
    answer:
      "Brankass is an unaudited hackathon prototype deployed on QoreChain Diana Testnet and should not hold mainnet value. It currently locks native `QOR` only (`ERC-20` support is out of scope), relies on the user safekeeping their offline `ML-DSA-87` veto `.json` keyfile (losing the keyfile disables emergency veto, though normal Time-Lock and Dead Man's Switch claims remain unaffected), and relies on Diana's `0x…0a02` precompile for creation-time PoP gating. Full details are in `LIMITS.md` and `THREAT_MODEL.md`.",
    meta: "Documented in LIMITS.md & THREAT_MODEL.md",
  },
];

const CATEGORIES: { id: FaqCategory; label: string }[] = [
  { id: "all", label: "All questions" },
  { id: "overview", label: "Overview" },
  { id: "crypto", label: "Cryptography & QoreChain" },
  { id: "judges", label: "For Judges" },
];

export function GitHubMark({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export default function JudgeFaqSection() {
  const [category, setCategory] = useState<FaqCategory>("all");
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);

  function handleCopyCommand(id: string, cmd: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(cmd).catch(() => {});
      setCopiedCmdId(id);
      window.setTimeout(() => setCopiedCmdId(null), 1800);
    }
  }

  const visibleItems =
    category === "all"
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.category === category);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="w-full max-w-[1440px] mx-auto mt-3 sm:mt-4 lg:mt-5 rounded-[24px] bg-[#FAF9F5] p-6 sm:p-10 lg:p-14"
    >
      <div className="max-w-[1100px] mx-auto space-y-8">
        {/* Header + Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E5714D]">
              Judge &amp; User Briefing
            </p>
            <h2
              id="faq-heading"
              className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-[#151615]"
            >
              Frequently asked{" "}
              <span className="font-serif italic font-normal text-[36px] sm:text-[44px] text-[#2C3426]">
                questions
              </span>
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#696C64]">
              Everything you need to understand what Brankass does, how QoreChain&apos;s native
              ML-DSA-87 precompiles enforce custody on-chain, and how to verify every claim.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter FAQ by topic"
            className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[#EFECE4] border border-[#151615]/6 self-start"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => {
                  setCategory(cat.id);
                  const firstMatch =
                    cat.id === "all"
                      ? FAQ_ITEMS[0]
                      : FAQ_ITEMS.find((i) => i.category === cat.id);
                  if (firstMatch) setOpenId(firstMatch.id);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat.id
                    ? "bg-[#2C3426] text-[#FAF9F5]"
                    : "text-[#696C64] hover:text-[#151615]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accordion List */}
        <div className="divide-y divide-[#151615]/8 border-y border-[#151615]/8">
          {visibleItems.map((item, idx) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="py-1">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? "" : item.id)}
                  aria-expanded={isOpen}
                  className="w-full py-4 sm:py-5 flex items-start justify-between gap-4 text-left cursor-pointer group"
                >
                  <div className="flex items-baseline gap-3 sm:gap-4 min-w-0">
                    <span className="font-mono text-xs text-[#C3C4C1] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="text-sm sm:text-base font-semibold text-[#151615] group-hover:text-[#2C3426] transition-colors">
                      {item.question}
                    </span>
                  </div>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                      isOpen
                        ? "bg-[#2C3426] text-[#FAF9F5] rotate-180"
                        : "bg-[#EFECE4] text-[#151615] group-hover:bg-[#F8E6DD]"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </button>

                {isOpen && (
                  <div className="pl-7 sm:pl-9 pr-4 pb-5 space-y-3">
                    <p className="text-sm leading-relaxed text-[#696C64] max-w-4xl">
                      {renderFormattedText(item.answer)}
                    </p>
                    {item.command && (
                      <div className="max-w-xl rounded-xl bg-[#2C3426] text-[#FAF9F5] px-4 py-2.5 flex items-center justify-between gap-3 border border-[#151615]/10">
                        <div className="flex items-center gap-2.5 min-w-0 font-mono text-xs">
                          <Terminal className="w-3.5 h-3.5 text-[#FA7F62] shrink-0" />
                          <span className="text-[#EFF2E9]/50 select-none">$</span>
                          <code className="truncate">{item.command}</code>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyCommand(item.id, item.command!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF9F5]/10 hover:bg-[#FAF9F5]/20 text-[11px] font-medium text-[#FAF9F5] transition-colors cursor-pointer shrink-0"
                        >
                          {copiedCmdId === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#4ADE80]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                    {item.meta && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#EFECE4]/80 font-mono text-[11px] text-[#2C3426]">
                        {item.meta}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Judge Verification & Links Strip */}
        <div className="rounded-2xl bg-[#2C3426] text-[#FAF9F5] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold">Ready to inspect or test Brankass live?</p>
            <p className="text-xs text-[#EFF2E9]/75">
              Immutable contract{" "}
              <a
                href={addressExplorerUrl(DEPLOYED_DIANA_CONTRACT_ADDRESS)}
                target="_blank"
                rel="noreferrer"
                className="font-mono underline underline-offset-2 hover:text-[#FA7F62]"
              >
                {shortenAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS, 8, 6)}
              </a>{" "}
              on QoreChain Diana Testnet (9800) · MIT License.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF9F5]/10 hover:bg-[#FAF9F5]/18 border border-[#FAF9F5]/15 text-xs font-semibold text-[#FAF9F5] transition-colors"
            >
              <GitHubMark className="w-4 h-4" />
              <span>GitHub Source</span>
              <ExternalLink className="w-3 h-3 opacity-75" />
            </a>

            <a
              href={DEMO_VIDEO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FAF9F5]/10 hover:bg-[#FAF9F5]/18 border border-[#FAF9F5]/15 text-xs font-semibold text-[#FAF9F5] transition-colors"
            >
              <PlayCircle className="w-4 h-4 text-[#FA7F62]" />
              <span>Watch Demo</span>
            </a>

            <Link
              href="/app"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FA7F62] hover:bg-[#f57456] text-xs font-semibold text-[#151615] transition-colors"
            >
              <span>Open Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
