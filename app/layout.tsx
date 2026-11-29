import type { Metadata } from "next";
import { Instrument_Sans, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Brankass — Quantum-Safe Vaults on QoreChain",
  description:
    "Quantum-safe time-lock, dead man's switch, and on-chain ML-DSA-87 emergency veto vaults built natively on QoreChain Diana Testnet.",
  openGraph: {
    title: "Brankass — Quantum-Safe Vaults on QoreChain",
    description:
      "Lock long-term savings, vesting schedules, and digital inheritance on QoreChain with native ML-DSA-87 post-quantum enforcement.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Brankass — Quantum-Safe Vaults on QoreChain",
    description:
      "Quantum-safe time-lock, dead man's switch, and on-chain ML-DSA-87 emergency veto vaults on QoreChain.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${instrumentSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="bg-[#FAF9F5] text-[#151615] antialiased">
        {children}
      </body>
    </html>
  );
}
