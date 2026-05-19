"use client";

import { useCallback, useEffect, useState } from "react";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerVisualCard } from "@/components/PlayerAvatar";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerSummary } from "@/lib/api";

const SLOTS = ["LW", "ST", "RW"] as const;

export default function FrontThreePage() {
  const { players, findByName } = usePlayers();
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({
    LW: null,
    ST: null,
    RW: null,
  });
  const [active, setActive] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  const analyze = useCallback(async () => {
    if (!SLOTS.every((s) => slots[s])) return;
    setLoading(true);
    const body: Record<string, string> = {};
    SLOTS.forEach((s) => {
      body[s] = slots[s]!.player_id;
    });
    try {
      const r = await api.analyzeFrontThree(body);
      setResult(r);
    } finally {
      setLoading(false);
    }
  }, [slots]);

  useEffect(() => {
    if (SLOTS.every((s) => slots[s])) analyze();
  }, [slots, analyze]);

  const assign = (p: PlayerSummary) => {
    if (!active) return;
    setSlots((prev) => ({ ...prev, [active]: p }));
    setActive(null);
  };

  const breakdown = {
    ...((result?.breakdown as Record<string, number>) || {}),
    goalThreat: result?.goalThreat as number,
    chanceCreation: result?.chanceCreation as number,
    widthScore: result?.widthScore as number,
    boxPresence: result?.boxPresence as number,
    pressingScore: result?.pressingScore as number,
    roleCoverage: result?.roleCoverage as number,
  };
  const cleanBreakdown = Object.fromEntries(
    Object.entries(breakdown).filter(([, v]) => typeof v === "number" && !Number.isNaN(v))
  );

  const loadDemo = () => {
    const m: Record<string, string> = {
      LW: "Phil Foden",
      ST: "Erling Haaland",
      RW: "Mohamed Salah",
    };
    const next: Record<string, PlayerSummary | null> = { ...slots };
    SLOTS.forEach((s) => {
      const pl = findByName(m[s]);
      if (pl) next[s] = pl;
    });
    setSlots(next);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Front Three Compatibility</h1>
          <p className="mt-1 max-w-2xl text-[var(--muted)]">
            Goal threat, creation, width, box presence, pressing, and creator/finisher/runner
            coverage — computed from tactical profiles of LW, ST, RW.
          </p>
        </div>
        <button type="button" className="btn-secondary text-sm" onClick={loadDemo}>
          Load demo front three
        </button>
      </div>

      <div className="card">
        <div className="flex flex-wrap justify-center gap-4">
          {SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setActive(s)}
              className={`min-w-[160px] rounded-xl border p-3 text-left transition ${
                active === s ? "border-pitch-500 bg-pitch-600/20" : "border-[var(--border)]"
              }`}
            >
              <p className="text-xs font-bold text-pitch-500">{s}</p>
              {slots[s] ? (
                <PlayerVisualCard
                  name={slots[s]!.name}
                  club={slots[s]!.club}
                  position={slots[s]!.position}
                  archetype={slots[s]!.archetype}
                  imageUrl={slots[s]!.imageUrl}
                  size="lg"
                  compact
                />
              ) : (
                <p className="mt-2 text-sm text-[var(--muted)]">Empty</p>
              )}
            </button>
          ))}
        </div>
      </div>

      {active && (
        <div className="card max-w-md">
          <p className="mb-2 text-sm">Assigning <span className="text-pitch-500">{active}</span></p>
          <PlayerSearch players={players} onSelect={assign} placeholder="Search attacker…" />
        </div>
      )}

      {loading && <p className="text-[var(--muted)]">Computing front three…</p>}

      {result && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <p className="badge inline-block">{result.attackingIdentity as string}</p>
            <p className="text-5xl font-bold text-pitch-500">{result.compatibilityScore as number}</p>
            <ScoreMeter label="Goal threat" score={result.goalThreat as number} />
            <ScoreMeter label="Chance creation" score={result.chanceCreation as number} />
            <ScoreMeter label="Width" score={result.widthScore as number} />
            <ScoreMeter label="Box presence" score={result.boxPresence as number} />
            <ScoreMeter label="Pressing" score={result.pressingScore as number} />
            <ScoreMeter label="Role coverage" score={result.roleCoverage as number} />
            <p className="text-sm font-medium text-pitch-500">
              Suggested profile: {result.suggestedMissingProfile as string}
            </p>
            <p className="text-sm text-[var(--muted)]">{result.explanation as string}</p>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <h4 className="font-semibold text-pitch-500">Strengths</h4>
                <ul className="list-disc pl-4 text-[var(--muted)]">
                  {(result.strengths as string[]).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-red-400">Risks</h4>
                <ul className="list-disc pl-4 text-[var(--muted)]">
                  {(result.risks as string[]).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          {Object.keys(cleanBreakdown).length > 0 && (
            <CompatibilityBreakdown breakdown={cleanBreakdown} title="Attacking unit breakdown" />
          )}
        </div>
      )}
    </div>
  );
}
