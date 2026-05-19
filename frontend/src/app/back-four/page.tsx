"use client";

import { useCallback, useEffect, useState } from "react";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerVisualCard } from "@/components/PlayerAvatar";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerSummary } from "@/lib/api";

const SLOTS = ["LB", "LCB", "RCB", "RB"] as const;

export default function BackFourPage() {
  const { players, findByName } = usePlayers();
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({
    LB: null,
    LCB: null,
    RCB: null,
    RB: null,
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
      const r = await api.analyzeBackFour(body);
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

  const breakdown = (result?.breakdown as Record<string, number>) || {};

  const loadDemo = () => {
    const m: Record<string, string> = {
      LB: "Riccardo Calafiori",
      LCB: "William Saliba",
      RCB: "Gabriel Magalhães",
      RB: "Jurrien Timber",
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
          <h1 className="text-3xl font-bold">Back Four Compatibility</h1>
          <p className="mt-1 max-w-2xl text-[var(--muted)]">
            ML analysis of LB–LCB–RCB–RB balance: stability, ball-playing, aerials, transition
            protection, width, and CB partnership — from normalized per-90 vectors.
          </p>
        </div>
        <button type="button" className="btn-secondary text-sm" onClick={loadDemo}>
          Load Arsenal demo
        </button>
      </div>

      <div className="card">
        <p className="mb-4 text-sm text-[var(--muted)]">Select slot → assign player</p>
        <div className="flex flex-wrap justify-center gap-3">
          {SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setActive(s)}
              className={`min-w-[140px] rounded-xl border p-3 text-left transition ${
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
          <PlayerSearch players={players} onSelect={assign} placeholder="Search defender…" />
        </div>
      )}

      {loading && <p className="text-[var(--muted)]">Computing back four…</p>}

      {result && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <p className="text-5xl font-bold text-pitch-500">{result.compatibilityScore as number}</p>
            <p className="text-sm text-[var(--muted)]">Compatibility (0–100)</p>
            <ScoreMeter label="Defensive stability" score={result.defensiveStability as number} />
            <ScoreMeter label="Ball-playing" score={result.ballPlayingScore as number} />
            <ScoreMeter label="Aerial security" score={result.aerialSecurity as number} />
            <ScoreMeter label="Transition protection" score={result.transitionProtection as number} />
            <ScoreMeter label="Width balance" score={result.widthBalance as number} />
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
          {Object.keys(breakdown).length > 0 && (
            <CompatibilityBreakdown breakdown={breakdown} title="Back four breakdown" />
          )}
        </div>
      )}
    </div>
  );
}
