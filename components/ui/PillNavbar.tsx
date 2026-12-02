"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ExternalLink, Menu, Wallet, X } from "lucide-react";

export interface PillNavItem {
  label: string;
  active?: boolean;
  href?: string;
  external?: boolean;
  onClick?: () => void;
}

interface PillNavbarProps {
  items: PillNavItem[];
  ctaLabel: string;
  ctaMobileLabel?: string;
  ctaHref?: string;
  ctaOnClick?: () => void;
  ctaVariant?: "coral" | "forest";
  ctaIcon?: "arrow" | "wallet";
}

export function VaultLatticeLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#2C3426" />
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI) / 4;
        const cx = 16 + 8.5 * Math.cos(a);
        const cy = 16 + 8.5 * Math.sin(a);
        return <circle key={i} cx={cx.toFixed(2)} cy={cy.toFixed(2)} r="2.2" fill="#FA7F62" />;
      })}
      <circle cx="16" cy="16" r="3.4" fill="#FAF9F5" />
    </svg>
  );
}

export default function PillNavbar({
  items,
  ctaLabel,
  ctaMobileLabel,
  ctaHref,
  ctaOnClick,
  ctaVariant = "coral",
  ctaIcon = "arrow",
}: PillNavbarProps) {
  const [open, setOpen] = useState(false);

  const ctaClasses =
    ctaVariant === "forest"
      ? "bg-[#2C3426] text-[#FAF9F5] hover:bg-[#1f261b]"
      : "bg-[#FA7F62] text-[#151615] hover:bg-[#f57456]";

  const innerCircleClasses =
    ctaVariant === "forest"
      ? "bg-[#FAF9F5]/15 text-[#FAF9F5]"
      : "bg-[#2C3426] text-[#FAF9F5]";

  const ctaContent = (
    <>
      <span className="hidden sm:inline">{ctaLabel}</span>
      <span className="sm:hidden">{ctaMobileLabel ?? ctaLabel}</span>
      <span
        className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 ${innerCircleClasses}`}
      >
        {ctaIcon === "wallet" ? (
          <Wallet className="w-3.5 h-3.5" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5" />
        )}
      </span>
    </>
  );

  return (
    <div className="w-full flex justify-center px-1 sm:px-2 relative z-30">
      <div className="bg-white/95 backdrop-blur-md rounded-full shadow-[0_6px_24px_rgba(21,22,21,0.06)] border border-[#151615]/10 pl-2.5 pr-2 py-1.5 w-full max-w-[820px] flex items-center gap-3 relative">
        {/* Brand Mark + Wordmark */}
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 shrink-0 pr-2 group"
          aria-label="Brankass Home"
        >
          <VaultLatticeLogo className="w-7 h-7 sm:w-8 sm:h-8 transition-transform group-hover:rotate-12" />
          <span className="font-serif italic text-[24px] leading-none tracking-tight text-[#151615]">
            brankass
          </span>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden md:flex items-center gap-6 mx-auto text-[13.5px] font-medium">
          {items.map((item) => {
            const inner = (
              <span className="inline-flex items-center gap-1.5">
                {item.active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FA7F62]" aria-hidden="true" />
                )}
                <span>{item.label}</span>
                {item.external && <ExternalLink className="w-3 h-3 opacity-60" />}
              </span>
            );

            const cls = `transition-colors cursor-pointer whitespace-nowrap ${
              item.active ? "text-[#151615] font-semibold" : "text-[#696C64] hover:text-[#151615]"
            }`;

            if (item.onClick) {
              return (
                <button key={item.label} type="button" onClick={item.onClick} className={cls}>
                  {inner}
                </button>
              );
            }
            if (item.external && item.href) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className={cls}
                >
                  {inner}
                </a>
              );
            }
            return (
              <Link key={item.label} href={item.href ?? "/"} className={cls}>
                {inner}
              </Link>
            );
          })}
        </nav>

        {/* Right Cluster */}
        <div className="ml-auto md:ml-0 flex items-center gap-2 shrink-0">
          {ctaHref ? (
            <Link
              href={ctaHref}
              className={`group inline-flex items-center gap-2.5 rounded-full pl-4 pr-1.5 py-1.5 text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${ctaClasses}`}
            >
              {ctaContent}
            </Link>
          ) : (
            <button
              type="button"
              onClick={ctaOnClick}
              className={`group inline-flex items-center gap-2.5 rounded-full pl-4 pr-1.5 py-1.5 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${ctaClasses}`}
            >
              {ctaContent}
            </button>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="md:hidden w-9 h-9 rounded-full bg-[#EFF2E9] text-[#151615] flex items-center justify-center hover:bg-[#e3e8db] transition-colors cursor-pointer"
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {open && (
          <div className="md:hidden absolute top-full left-2 right-2 mt-2 bg-white rounded-2xl shadow-xl border border-[#151615]/10 p-3 z-40 flex flex-col gap-1">
            {items.map((item) => {
              const cls = `w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                item.active
                  ? "bg-[#EFF2E9] text-[#151615] font-semibold"
                  : "text-[#696C64] hover:bg-[#FAF9F5] hover:text-[#151615]"
              }`;

              if (item.onClick) {
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      item.onClick?.();
                      setOpen(false);
                    }}
                    className={cls}
                  >
                    <span>{item.label}</span>
                    {item.active && <span className="w-2 h-2 rounded-full bg-[#FA7F62]" />}
                  </button>
                );
              }
              if (item.external && item.href) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpen(false)}
                    className={cls}
                  >
                    <span>{item.label}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </a>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href ?? "/"}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  <span>{item.label}</span>
                  {item.active && <span className="w-2 h-2 rounded-full bg-[#FA7F62]" />}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
