"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Map, Shield, Trophy, UsersRound } from "lucide-react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerSearch } from "@/components/PlayerSearch";
import { usePlayers } from "@/hooks/usePlayers";

const demos = [
  {
    label: "Analyze Saka + Ødegaard",
    href: "/duo?a=Bukayo%20Saka&b=Martin%20%C3%98degaard",
  },
  {
    label: "Build an Arsenal midfield",
    href: "/trio?p1=Declan%20Rice&p2=Martin%20%C3%98degaard&p3=Bukayo%20Saka",
  },
  {
    label: "Find a Haaland partner",
    href: "/recommend?for=Erling%20Haaland",
  },
  { label: "Explore Premier League map", href: "/map" },
];

export default function HomePage() {
  const router = useRouter();
  const { players, loading, error } = usePlayers();
  const clubCount = new Set(players.map((p) => p.club)).size;
  const featuredNames = [
    "Bukayo Saka",
    "Erling Haaland",
    "Mohamed Salah",
    "Cole Palmer",
    "Martin Ødegaard",
    "Phil Foden",
  ];
  const featuredPlayers = featuredNames.flatMap((name) => {
    const player = players.find((p) => p.name.includes(name));
    return player ? [player] : [];
  });

  return (
    <div className="space-y-12">
      <section className="pitch-board relative overflow-hidden px-5 py-8 sm:px-8 lg:px-10">
        <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/20 px-3 py-1 text-xs font-semibold uppercase text-pitch-100">
              <Trophy className="h-3.5 w-3.5 text-[var(--gold)]" />
              Premier League roster
            </div>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              Build matchday chemistry from the whole league.
            </h1>
            <p className="mt-4 max-w-2xl text-base text-[var(--muted)] sm:text-lg">
              Search real Premier League players, inspect their archetypes, and test how
              partnerships, units, and full XIs link up on the pitch.
            </p>
            {!loading && players.length > 0 && (
              <div className="mt-7 max-w-xl">
                <PlayerSearch
                  players={players}
                  placeholder="Search all Premier League players..."
                  onSelect={(p) => router.push(`/dna?id=${encodeURIComponent(p.player_id)}`)}
                />
              </div>
            )}
            {error && (
              <p className="mt-4 text-sm text-red-400">
                API offline - start backend: <code>uvicorn app.main:app --reload</code>
              </p>
            )}
            <div className="mt-6 grid max-w-2xl grid-cols-3 gap-3 text-sm">
              <div className="rounded-lg border border-white/15 bg-black/20 p-3">
                <p className="text-2xl font-bold text-pitch-100">{players.length || "..."}</p>
                <p className="text-[var(--muted)]">players</p>
              </div>
              <div className="rounded-lg border border-white/15 bg-black/20 p-3">
                <p className="text-2xl font-bold text-pitch-100">{clubCount || "..."}</p>
                <p className="text-[var(--muted)]">clubs</p>
              </div>
              <div className="rounded-lg border border-white/15 bg-black/20 p-3">
                <p className="text-2xl font-bold text-pitch-100">18</p>
                <p className="text-[var(--muted)]">traits</p>
              </div>
            </div>
          </div>
          <div className="relative min-h-[300px] rounded-lg border border-white/15 bg-black/20 p-5">
            <div className="absolute inset-x-8 top-1/2 border-t border-white/15" />
            <div className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />
            <div className="relative grid h-full min-h-[260px] grid-cols-3 items-center gap-4">
              {featuredPlayers.map((player, index) => (
                <Link
                  key={player.player_id}
                  href={`/dna?id=${encodeURIComponent(player.player_id)}`}
                  className={`group flex flex-col items-center gap-2 rounded-lg border border-white/10 bg-[#07110c]/80 p-3 text-center transition hover:-translate-y-1 hover:border-pitch-400/60 ${
                    index === 1 || index === 4 ? "translate-y-8" : ""
                  }`}
                >
                  <PlayerAvatar
                    name={player.name}
                    imageUrl={player.imageUrl}
                    position={player.position}
                    size="xl"
                  />
                  <span className="line-clamp-2 text-xs font-semibold">{player.name}</span>
                  <span className="text-[10px] text-[var(--muted)]">{player.club}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Quick demos</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {demos.map((d, index) => {
            const icons = [UsersRound, Shield, Activity, Map];
            const Icon = icons[index] || Activity;
            return (
              <Link
                key={d.href}
                href={d.href}
                className="card flex items-center gap-3 transition hover:border-pitch-400/50 hover:bg-pitch-900/20"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-pitch-100">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-left text-sm font-semibold">{d.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {[
          {
            title: "Player DNA",
            desc: "Archetypes, radar traits, PCA location, and feature explanations.",
            href: "/dna",
          },
          {
            title: "Duo Chemistry",
            desc: "Complementarity, role overlap, and tactical duo typing.",
            href: "/duo",
          },
          {
            title: "Team Builder",
            desc: "Formation-based XI with attack, midfield, and defensive scores.",
            href: "/team",
          },
        ].map((f) => (
          <Link key={f.href} href={f.href} className="card block hover:border-pitch-600/40">
            <h3 className="mb-2 text-lg font-semibold text-pitch-500">{f.title}</h3>
            <p className="text-sm text-[var(--muted)]">{f.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
