import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { CircleDot } from "lucide-react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "LinkUp — ML Soccer Chemistry",
  description: "ML-powered soccer chemistry for players, trios, and teams.",
};

const nav = [
  { href: "/", label: "Home" },
  { href: "/dna", label: "DNA" },
  { href: "/duo", label: "Duo" },
  { href: "/trio", label: "Trio" },
  { href: "/back-four", label: "Back 4" },
  { href: "/front-three", label: "Front 3" },
  { href: "/team", label: "Team" },
  { href: "/coach-fit", label: "Coach fit" },
  { href: "/recommend", label: "Missing" },
  { href: "/map", label: "PCA" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[#06120b]/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-pitch-100">
                <CircleDot className="h-5 w-5" />
              </span>
              <span className="text-xl font-bold text-pitch-100">LinkUp</span>
              <span className="hidden text-xs text-[var(--muted)] sm:inline">
                Premier League chemistry lab
              </span>
            </Link>
            <nav className="flex flex-wrap gap-1 sm:gap-4">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-2 py-1 text-sm text-[var(--muted)] transition hover:bg-white/5 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
