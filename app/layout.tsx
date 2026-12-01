import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const instrumentSans = localFont({
  src: "./fonts/InstrumentSans-Latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-instrument-sans",
  display: "swap",
});

const instrumentSerif = localFont({
  src: [
    {
      path: "./fonts/InstrumentSerif-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/InstrumentSerif-Italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-instrument-serif",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Latin.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://brankass.vercel.app"),
  title: "Brankass — Quantum-Safe Vaults on QoreChain",
  description:
    "Quantum-safe time-lock, dead man's switch, and on-chain ML-DSA-87 emergency veto vaults built natively on QoreChain Diana Testnet.",
  openGraph: {
    title: "Brankass — Quantum-Safe Vaults on QoreChain",
    description:
      "Lock long-term savings, vesting schedules, and digital inheritance on QoreChain with native ML-DSA-87 post-quantum enforcement.",
    type: "website",
    images: ["/images/brankass-cover.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Brankass — Quantum-Safe Vaults on QoreChain",
    description:
      "Quantum-safe time-lock, dead man's switch, and on-chain ML-DSA-87 emergency veto vaults on QoreChain.",
    images: ["/images/brankass-cover.jpg"],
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
