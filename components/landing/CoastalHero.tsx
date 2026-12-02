"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { DIANA_EXPLORER_URL, GITHUB_REPO_URL } from "@/lib/qorechain/config";
import JudgeFaqSection, { GitHubMark } from "@/components/landing/JudgeFaqSection";

export default function CoastalHero() {
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  const ease = [0.16, 1, 0.3, 1] as const;

  return (
    <div className="min-h-screen w-full bg-[#F8E6DD] text-[#151615] p-3 sm:p-4 lg:p-5 flex flex-col">
      {/* Main Split Frame */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-5 items-stretch">
        {/* LEFT PANEL: Architectural Post-Quantum Vault Visual + Floating Preview Cards */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease }}
          className="order-2 lg:order-1 lg:col-span-6 xl:col-span-5 relative min-h-[540px] sm:min-h-[620px] lg:min-h-[calc(100vh-2.5rem)] rounded-[24px] overflow-hidden bg-[#2C3426] flex flex-col justify-between p-5 sm:p-7"
        >
          {/* Architectural post-quantum vault chamber illustration */}
          <Image
            src="/images/brankass-vault-hero.jpg"
            alt="Architectural post-quantum bank vault chamber with glowing ML-DSA-87 lattice time-lock mechanism"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 46vw"
            className="object-cover object-center"
          />

          {/* Measured scrim for legibility across vault interior and dark floor */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#151615]/15 via-transparent to-[#151615]/75"
          />

          {/* Subtle top ambient lattice nodes */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-6 left-8 w-44 h-16 opacity-60"
            viewBox="0 0 180 64"
            fill="none"
          >
            <circle cx="14" cy="18" r="1.5" fill="#FAF9F5" />
            <circle cx="52" cy="10" r="1" fill="#FAF9F5" />
            <circle cx="96" cy="24" r="1.5" fill="#FAF9F5" />
            <circle cx="138" cy="14" r="1" fill="#FAF9F5" />
            <circle cx="164" cy="36" r="1.25" fill="#FAF9F5" />
          </svg>

          {/* Floating Vault UI Card Stack */}
          <div className="relative z-10 mt-6 sm:mt-10 flex flex-col items-center">
            <div className="w-full max-w-[390px] relative">
              {/* Card 1: Coral Balance Card */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.35, ease }}
                className="relative z-20 w-[86%] rounded-2xl bg-[#FE8A70] text-[#151615] p-5 shadow-[0_18px_40px_rgba(21,22,21,0.18)]"
              >
                <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.06em] text-[#151615]/75">
                  <span>Protected vaults</span>
                  <span className="font-mono">Diana · 9800</span>
                </div>
                <div className="mt-2 font-mono text-[30px] sm:text-[34px] font-semibold leading-none tracking-tight tabular-nums">
                  475.00 QOR
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#151615]/85">
                    ML-DSA-87 verified · 3 active
                  </span>
                  <Link
                    href="/app?tab=vaults"
                    className="font-semibold underline underline-offset-4 hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
                  >
                    View detail
                  </Link>
                </div>
              </motion.div>

              {/* Card 2: Frosted Glass Vault Activity Card */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.5, ease }}
                className="relative z-10 -mt-3 ml-auto w-[92%] rounded-2xl bg-[#FAF9F5]/82 backdrop-blur-md border border-white/50 text-[#151615] overflow-hidden shadow-[0_18px_40px_rgba(21,22,21,0.16)]"
              >
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs sm:text-[13px]">
                    <span className="font-medium truncate pr-2">Family Inheritance Switch</span>
                    <span className="font-mono font-semibold text-[#2C3426] tabular-nums whitespace-nowrap">
                      125.00 QOR
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs sm:text-[13px] text-[#696C64]">
                    <span className="truncate pr-2">Q4 Contributor Grant</span>
                    <span className="font-mono font-medium text-[#E5714D] tabular-nums whitespace-nowrap">
                      Unlock ready
                    </span>
                  </div>
                </div>
                <div className="bg-[#FAF9F5] px-4 py-3 border-t border-[#151615]/8 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#151615] font-medium truncate">
                    Heartbeat check-in due soon
                  </span>
                  <Link
                    href="/app?tab=vaults"
                    className="inline-flex items-center gap-1 font-semibold text-[#151615] hover:text-[#FA7F62] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Check in</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </motion.div>

              {/* Card 3: Deep Forest Quantum Shield Card */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.65, ease }}
                className="relative z-20 -mt-5 w-[64%] rounded-2xl bg-[#2C3426] text-[#FAF9F5] p-4 shadow-[0_20px_44px_rgba(21,22,21,0.28)]"
              >
                <div className="flex items-center justify-between text-[11px] text-[#EFF2E9]/70">
                  <span>Quantum shield</span>
                  <span className="font-mono">FIPS-204</span>
                </div>
                <div className="mt-5 font-serif italic text-[32px] leading-none tracking-tight text-[#FAF9F5]">
                  brankass
                </div>
                <div className="mt-2 text-[11px] text-[#EFF2E9]/65 font-mono">
                  0x…0a01 · 0x…0a02
                </div>
              </motion.div>
            </div>
          </div>

          {/* Bottom-Left Signature Editorial Corner Greeting */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.8, ease }}
            className="relative z-10 mt-10 pt-4"
          >
            <p className="text-[#FAF9F5] text-4xl sm:text-5xl leading-[0.98] tracking-tight font-medium">
              Hey,
              <span className="block font-serif italic font-normal text-[44px] sm:text-[54px] mt-0.5">
                it&apos;s brankass!
              </span>
            </p>
          </motion.div>
        </motion.section>

        {/* RIGHT COLUMN: Calm Off-White Editorial Canvas */}
        <section className="order-1 lg:order-2 lg:col-span-6 xl:col-span-7 rounded-[24px] bg-[#FAF9F5] flex flex-col justify-between p-6 sm:p-8 lg:p-10 min-h-[540px] lg:min-h-[calc(100vh-2.5rem)]">
          {/* Minimal 3-Zone Header */}
          <motion.header
            initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease }}
            className="flex items-center justify-between gap-4"
          >
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="w-11 h-11 rounded-xl bg-[#EFF2E9] text-[#151615] flex items-center justify-center hover:bg-[#e4e9dc] transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href="/"
              className="font-serif italic text-[28px] leading-none tracking-tight text-[#151615] whitespace-nowrap shrink-0"
            >
              brankass
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="View Brankass source code on GitHub"
                title="Source code on GitHub"
                className="w-11 h-11 rounded-xl bg-[#EFF2E9] text-[#151615] flex items-center justify-center hover:bg-[#e4e9dc] transition-colors shrink-0"
              >
                <GitHubMark className="w-5 h-5" />
              </a>

              <Link
                href="/app"
                aria-label="Launch Brankass workspace"
                className="w-11 h-11 rounded-xl bg-[#2C3426] text-[#FAF9F5] flex items-center justify-center hover:bg-[#1f261b] transition-colors shrink-0"
              >
                <ShieldCheck className="w-5 h-5" />
              </Link>
            </div>
          </motion.header>

          {/* Centerpiece Editorial Statement */}
          <div className="my-auto py-12 sm:py-16 flex flex-col items-center text-center max-w-[540px] mx-auto">
            <h1 className="text-[42px] sm:text-[54px] xl:text-[64px] leading-[1.03] tracking-[-0.03em] font-medium text-[#151615] text-balance">
              <motion.span
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.12, ease }}
                className="block"
              >
                Vaults that
              </motion.span>
              <motion.span
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.22, ease }}
                className="block"
              >
                outlast the
              </motion.span>
              <motion.span
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.32, ease }}
                className="block font-serif italic font-normal text-[48px] sm:text-[62px] xl:text-[72px] text-[#151615]"
              >
                quantum era
              </motion.span>
            </h1>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.44, ease }}
              className="mt-6 text-[15px] sm:text-[16px] leading-[1.65] text-[#696C64] max-w-[42ch]"
            >
              One self-custodial vault for time-locked savings, automated inheritance, and
              on-chain ML-DSA-87 emergency rescue on QoreChain.
            </motion.p>

            {/* Centered Coral CTA with Embedded Dark Square Arrow */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.56, ease }}
              className="mt-9 flex flex-col items-center gap-4"
            >
              <Link
                href="/app"
                className="group inline-flex items-center justify-between gap-4 pl-6 pr-2 py-2 rounded-full bg-[#FA7F62] text-[#151615] font-medium text-[15px] shadow-[0_12px_28px_rgba(250,127,98,0.28)] hover:-translate-y-0.5 hover:bg-[#f57456] transition-all duration-150 whitespace-nowrap"
              >
                <span>Open a vault</span>
                <span className="w-9 h-9 rounded-full bg-[#2C3426] text-[#FAF9F5] flex items-center justify-center group-hover:translate-x-0.5 transition-transform duration-150">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>

              <Link
                href="/app?mode=sandbox&tab=veto"
                className="text-sm text-[#696C64] hover:text-[#151615] underline underline-offset-4 decoration-[#C3C4C1] transition-colors whitespace-nowrap"
              >
                Try interactive ML-DSA-87 Q-Day Drill
              </Link>
            </motion.div>
          </div>

          {/* Quiet Footer Facts */}
          <motion.footer
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.72, ease }}
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#696C64]"
          >
            <span>Zero backend</span>
            <span aria-hidden="true" className="text-[#C3C4C1]">
              ·
            </span>
            <span>On-chain ML-DSA-87 precompiles</span>
            <span aria-hidden="true" className="text-[#C3C4C1]">
              ·
            </span>
            <span>QoreChain Diana Testnet</span>
            <span aria-hidden="true" className="text-[#C3C4C1]">
              ·
            </span>
            <a
              href="#faq"
              className="font-medium text-[#151615] hover:text-[#E5714D] underline underline-offset-4 decoration-[#C3C4C1] transition-colors"
            >
              FAQ &amp; How it works ↓
            </a>
          </motion.footer>
        </section>
      </div>

      {/* Scrollable Judge & User FAQ Section */}
      <JudgeFaqSection />

      {/* Clean Slide-Over Menu Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#151615]/40 backdrop-blur-[2px] flex justify-start"
            onClick={() => setMenuOpen(false)}
          >
            <motion.aside
              initial={prefersReducedMotion ? false : { x: -320 }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: -320 }}
              transition={{ duration: 0.24, ease }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] h-full bg-[#FAF9F5] p-6 sm:p-8 flex flex-col justify-between shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between pb-6 border-b border-[#151615]/10">
                  <span className="font-serif italic text-2xl text-[#151615]">brankass</span>
                  <button
                    type="button"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="w-10 h-10 rounded-xl bg-[#EFF2E9] text-[#151615] flex items-center justify-center hover:bg-[#e3e8db] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav className="mt-8 flex flex-col gap-5 text-[16px] font-medium text-[#151615]">
                  <Link
                    href="/app?tab=create"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-[#FA7F62] transition-colors"
                  >
                    01. Create a Quantum Vault
                  </Link>
                  <Link
                    href="/app?tab=vaults"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-[#FA7F62] transition-colors"
                  >
                    02. Active Vaults &amp; Heartbeats
                  </Link>
                  <Link
                    href="/app?tab=veto"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-[#FA7F62] transition-colors"
                  >
                    03. ML-DSA-87 Emergency Veto
                  </Link>
                  <a
                    href="#faq"
                    onClick={() => setMenuOpen(false)}
                    className="hover:text-[#FA7F62] transition-colors"
                  >
                    04. FAQ &amp; How It Works
                  </a>
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-[#696C64] hover:text-[#151615] transition-colors"
                  >
                    <GitHubMark className="w-4 h-4" />
                    <span>GitHub Repository</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <a
                    href={DIANA_EXPLORER_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-[#696C64] hover:text-[#151615] transition-colors"
                  >
                    <span>QoreChain Diana Explorer</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </nav>
              </div>

              <div className="pt-6 border-t border-[#151615]/10 text-xs leading-relaxed text-[#696C64]">
                <p className="font-medium text-[#151615]">Built for Build Before Q-Day</p>
                <p className="mt-1">
                  Enforces QoreChain precompiles{" "}
                  <span className="font-mono text-[#151615]">0x…0a01</span> and{" "}
                  <span className="font-mono text-[#151615]">0x…0a02</span> on Diana Testnet
                  (Chain ID 9800).
                </p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
