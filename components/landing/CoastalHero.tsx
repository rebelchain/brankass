"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  HeartPulse,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import ArcGauge from "@/components/ui/ArcGauge";
import PillNavbar from "@/components/ui/PillNavbar";
import {
  DEPLOYED_DIANA_CONTRACT_ADDRESS,
  DIANA_EXPLORER_URL,
  addressExplorerUrl,
  shortenAddress,
} from "@/lib/qorechain/config";

export default function CoastalHero() {
  const [vaultView, setVaultView] = useState<"deadman" | "timelock">("deadman");
  const [shieldView, setShieldView] = useState<"gate" | "veto">("gate");

  return (
    <div className="min-h-screen w-full bg-[#F8E6DD] text-[#151615] p-3 sm:p-4">
      {/* Framed Rounded Hero Container */}
      <div className="relative w-full min-h-[calc(100vh-24px)] sm:min-h-[calc(100vh-32px)] overflow-hidden bg-[#FAF9F5] rounded-2xl sm:rounded-[28px] border border-[#151615]/8 flex flex-col justify-between">
        {/* Subtle Warm Editorial Aura & Architectural Lattice */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 18% 12%, rgba(250, 127, 98, 0.14) 0%, transparent 45%), radial-gradient(circle at 84% 18%, rgba(44, 52, 38, 0.08) 0%, transparent 48%)",
          }}
        />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.035]"
        >
          <defs>
            <pattern id="brankass-grid" width="64" height="64" patternUnits="userSpaceOnUse">
              <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#151615" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#brankass-grid)" />
        </svg>

        {/* Top Floating Pill Navbar */}
        <div className="relative z-20 pt-4 sm:pt-6 px-3 sm:px-4">
          <PillNavbar
            items={[
              { label: "Overview", href: "/", active: true },
              { label: "Active Vaults", href: "/app?tab=vaults" },
              { label: "Create Vault", href: "/app?tab=create" },
              { label: "Q-Day Drill", href: "/app?tab=veto" },
              { label: "Explorer", href: DIANA_EXPLORER_URL, external: true },
            ]}
            ctaLabel="Open Workspace"
            ctaMobileLabel="Workspace"
            ctaHref="/app"
            ctaVariant="coral"
            ctaIcon="arrow"
          />
        </div>

        {/* Centered Editorial Hero Copy */}
        <div className="relative z-10 flex flex-col items-center px-4 pt-8 sm:pt-12 pb-6 sm:pb-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white rounded-full px-4 py-1.5 shadow-xs border border-[#151615]/8 text-xs sm:text-[13px] font-medium text-[#151615]">
            <span className="w-2 h-2 rounded-full bg-[#FA7F62]" aria-hidden="true" />
            <span>QoreChain Diana (9800)</span>
            <span className="text-[#C3C4C1]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs text-[#696C64]">FIPS-204 ML-DSA-87</span>
          </div>

          <h1
            className="mt-5 sm:mt-6 max-w-4xl text-[#151615] text-balance"
            style={{
              fontSize: "clamp(38px, 6.5vw, 72px)",
              lineHeight: 1.03,
              fontWeight: 500,
              letterSpacing: "-0.025em",
            }}
          >
            Vaults that outlast{" "}
            <span className="block sm:inline">
              the{" "}
              <span className="font-serif italic font-normal text-[#2C3426]">
                quantum era
              </span>
            </span>
          </h1>

          <p
            className="mt-4 sm:mt-5 text-[#696C64] max-w-[50ch] px-2 leading-relaxed"
            style={{ fontSize: "clamp(14px, 2.2vw, 16.5px)" }}
          >
            Self-custodial time-lock savings, Dead Man&apos;s Switch inheritance, and
            4,627-byte ML-DSA-87 emergency rescue enforced directly in Solidity.
          </p>

          <div className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/app"
              className="group inline-flex items-center gap-3 bg-[#2C3426] text-[#FAF9F5] rounded-full pl-6 pr-2 py-2 text-sm font-medium shadow-[0_12px_28px_rgba(44,52,38,0.2)] hover:bg-[#1f261b] transition-all"
            >
              <span>Open a vault</span>
              <span className="w-7 h-7 rounded-full bg-[#FA7F62] text-[#151615] flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                <ChevronRight className="w-4 h-4" />
              </span>
            </Link>

            <Link
              href="/app?mode=sandbox&tab=veto"
              className="inline-flex items-center gap-2 bg-white text-[#151615] border border-[#151615]/12 rounded-full px-5 py-2.5 text-sm font-medium hover:border-[#FA7F62] transition-colors"
            >
              <ShieldAlert className="w-4 h-4 text-[#FA7F62]" />
              <span>Try Q-Day Veto Drill</span>
            </Link>
          </div>
        </div>

        {/* Bento 3-Card Interactive Dashboard Tray */}
        <div className="relative z-10 px-3 sm:px-5 pb-4 sm:pb-6">
          <div className="bg-[#EFECE4] rounded-3xl p-3.5 sm:p-5 w-full max-w-[1000px] mx-auto border border-[#151615]/6 shadow-[0_20px_50px_rgba(21,22,21,0.07)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
              {/* Card 1: Protected Custody & Heartbeat Arc Gauge */}
              <div className="bg-white rounded-2xl p-5 flex flex-col justify-between border border-[#151615]/6">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#E5714D]">
                      {vaultView === "deadman" ? "Dead Man's Switch" : "Fixed Time-Lock"}
                    </span>
                    <span className="font-mono text-[11px] text-[#696C64]">Diana · 9800</span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[26px] font-semibold tracking-tight text-[#151615] tabular-nums">
                      {vaultView === "deadman" ? "475.00 QOR" : "125.00 QOR"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF2E9] text-[#16A34A] px-2.5 py-0.5 text-[11px] font-semibold">
                      <HeartPulse className="w-3 h-3" />
                      <span>{vaultView === "deadman" ? "3 Active" : "Locked"}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#696C64]">
                    {vaultView === "deadman"
                      ? "Owner heartbeat resets heir unlock window"
                      : "Immutable maturity timestamp on-chain"}
                  </p>
                </div>

                <div className="my-2">
                  <ArcGauge
                    percent={vaultView === "deadman" ? 88 : 100}
                    centerLabel={vaultView === "deadman" ? "88%" : "100%"}
                    subLabel={vaultView === "deadman" ? "Check-in window" : "Horizon armed"}
                    color="#FA7F62"
                    minLabel="60s min"
                    maxLabel="10y max"
                  />
                </div>

                <div className="bg-[#FAF9F5] border border-[#151615]/8 rounded-full p-1 flex text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setVaultView("deadman")}
                    className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                      vaultView === "deadman"
                        ? "bg-white text-[#151615] shadow-xs font-semibold"
                        : "text-[#696C64] hover:text-[#151615]"
                    }`}
                  >
                    Inheritance
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultView("timelock")}
                    className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                      vaultView === "timelock"
                        ? "bg-white text-[#151615] shadow-xs font-semibold"
                        : "text-[#696C64] hover:text-[#151615]"
                    }`}
                  >
                    Time-Lock
                  </button>
                </div>
              </div>

              {/* Card 2: Vault Architecture & Live Contract Card */}
              <div className="bg-[#2C3426] text-[#FAF9F5] rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="relative h-28 w-full rounded-xl overflow-hidden border border-white/10">
                    <Image
                      src="/images/brankass-vault-hero.jpg"
                      alt="Brankass post-quantum vault chamber"
                      fill
                      sizes="(max-width: 1024px) 90vw, 320px"
                      className="object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#151615]/80 via-[#151615]/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#FAF9F5]">Zero Backend</span>
                      <span className="font-mono text-[#FA7F62]">7,862 B Solidity</span>
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                      <span className="text-[#EFF2E9]/70 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#FA7F62]" />
                        Veto commitment
                      </span>
                      <span className="font-mono text-[#FAF9F5]">32 B keccak256</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                      <span className="text-[#EFF2E9]/70 inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#86EFAC]" />
                        Recovery note
                      </span>
                      <span className="font-mono text-[#FAF9F5]">32 B SHAKE-256</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-2 flex items-center justify-between gap-2">
                  <a
                    href={addressExplorerUrl(DEPLOYED_DIANA_CONTRACT_ADDRESS)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[11px] text-[#EFF2E9]/75 hover:text-[#FA7F62] inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{shortenAddress(DEPLOYED_DIANA_CONTRACT_ADDRESS, 6, 4)}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>

                  <Link
                    href="/app?tab=create"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FA7F62] text-[#151615] px-4 py-1.5 text-xs font-semibold hover:bg-[#f57456] transition-colors"
                  >
                    <span>Configure</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Card 3: Native Precompile Shield Gauge */}
              <div className="bg-white rounded-2xl p-5 flex flex-col justify-between border border-[#151615]/6 sm:col-span-2 lg:col-span-1">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2C3426]">
                      {shieldView === "gate" ? "Creation Gate" : "Emergency Veto"}
                    </span>
                    <span className="font-mono text-[11px] text-[#696C64]">
                      {shieldView === "gate" ? "0x…0a02" : "0x…0a01"}
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[26px] font-semibold tracking-tight text-[#151615] tabular-nums">
                      {shieldView === "gate" ? "PoP Gate" : "4,627 B"}
                    </span>
                    <span className="rounded-full bg-[#F8E6DD] text-[#E5714D] px-2.5 py-0.5 text-[11px] font-semibold font-mono">
                      {shieldView === "gate" ? "Alg 1" : "~84k gas"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#696C64]">
                    {shieldView === "gate"
                      ? "Rejects deposits without registered ML-DSA-87"
                      : "Verifies FIPS-204 rescue signature in Solidity"}
                  </p>
                </div>

                <div className="my-2">
                  <ArcGauge
                    percent={100}
                    centerLabel={shieldView === "gate" ? "0x0a02" : "0x0a01"}
                    subLabel={shieldView === "gate" ? "pqcKeyStatus" : "pqcVerify"}
                    color="#2C3426"
                    minLabel="2,592B pk"
                    maxLabel="NIST Cat-5"
                  />
                </div>

                <div className="bg-[#FAF9F5] border border-[#151615]/8 rounded-full p-1 flex text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setShieldView("gate")}
                    className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                      shieldView === "gate"
                        ? "bg-white text-[#151615] shadow-xs font-semibold"
                        : "text-[#696C64] hover:text-[#151615]"
                    }`}
                  >
                    0x…0a02 Gate
                  </button>
                  <button
                    type="button"
                    onClick={() => setShieldView("veto")}
                    className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                      shieldView === "veto"
                        ? "bg-white text-[#151615] shadow-xs font-semibold"
                        : "text-[#696C64] hover:text-[#151615]"
                    }`}
                  >
                    0x…0a01 Veto
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
