"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerCard } from "@/components/PlayerCard";
import { PlayerSearch } from "@/components/PlayerSearch";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerSummary } from "@/lib/api";

const UNIT_TYPES = [
  { value: "midfield", label: "Midfield trio" },
  { value: "front_three", label: "Front three" },
  { value: "defensive_unit", label: "Defensive unit" },
  { value: "custom", label: "Custom trio" },
];

function TrioContent() {
  const params = useSearchParams();
  const { players, findByName } = usePlayers();
  const [selected, setSelected] = useState<PlayerSummary[]>([]);
  const [unitType, setUnitType] = useState("midfield");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [recs, setRecs] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!players.length) return;
    const n1 = params.get("p1");
    const n2 = params.get("p2");
    const n3 = params.get("p3");
    if (!n1 && !n2 && !n3) return;
    const t = [n1, n2, n3]
      .map((n) => (n ? findByName(n) : null))
      .filter((x): x is PlayerSummary => Boolean(x));
    if (t.length === 3) setSelected(t);
  }, [params, players, findByName]);

  useEffect(() => {
    if (selected.length !== 3) return;
    setLoading(true);
    const ids = selected.map((p) => p.player_id);
    Promise.all([api.analyzeTrio(ids, unitType), api.recommend("trio", ids, unitType)])
      .then(([trio, recommend]) => {
        setResult(trio);
        setRecs(recommend);
      })
      .finally(() => setLoading(false));
  }, [selected, unitType]);

  const addPlayer = (p: PlayerSummary) => {
    if (selected.length >= 3 || selected.find((s) => s.player_id === p.player_id)) return;
    setSelected([...selected, p]);
  };

  const breakdown = (result?.breakdown as Record<string, number>) || {};

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Trio Builder</h1>
        <p className="mt-1 text-[var(--muted)]">
          Role coverage, unit identity, and missing-role detection.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {UNIT_TYPES.map((u) => (
          <button
            key={u.value}
            type="button"
            onClick={() => setUnitType(u.value)}
            className={`rounded-lg px-4 py-2 text-sm ${
              unitType === u.value ? "btn-primary" : "btn-secondary"
            }`}
          >
            {u.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            {selected[i] ? (
              <PlayerCard
                player={selected[i]}
                onRemove={() => setSelected(selected.filter((_, j) => j !== i))}
              />
            ) : (
              <PlayerSearch
                players={players}
                onSelect={addPlayer}
                selectedIds={selected.map((s) => s.player_id)}
                placeholder={`Player ${i + 1}`}
              />
            )}
          </div>
        ))}
      </div>

      {loading && <p className="text-[var(--muted)]">Analyzing trio...</p>}

      {result && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <div className="text-center">
              <p className="text-5xl font-bold text-pitch-500">
                {result.compatibilityScore as number}
              </p>
              <p className="text-sm text-[var(--muted)]">Trio compatibility</p>
              <span className="badge mt-2">{result.unitIdentity as string}</span>
            </div>
            <ScoreMeter label="Role coverage" score={result.roleCoverageScore as number} />
            <ScoreMeter label="Tactical balance" score={result.tacticalBalanceScore as number} />
            <p className="text-sm">
              <span className="text-pitch-500">Missing role:</span> {result.missingRole as string}
            </p>
            <p className="text-sm">
              <span className="text-pitch-500">Add:</span> {result.suggestedArchetype as string}
            </p>
            <p className="text-sm text-[var(--muted)]">{result.explanation as string}</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <h4 className="font-semibold text-pitch-500">Strengths</h4>
                <ul className="list-disc pl-4 text-[var(--muted)]">
                  {(result.strengths as string[])?.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-red-400">Weaknesses</h4>
                <ul className="list-disc pl-4 text-[var(--muted)]">
                  {(result.weaknesses as string[])?.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {Object.keys(breakdown).length > 0 && (
            <CompatibilityBreakdown breakdown={breakdown} title="Trio breakdown" />
          )}

          {recs && (
            <div className="card lg:col-span-2">
              <h3 className="mb-2 font-semibold">Missing piece recommendations</h3>
              <p className="mb-4 text-sm text-red-400">{recs.problem as string}</p>
              <p className="mb-2 text-sm">
                Recommended archetype:{" "}
                <span className="badge">{recs.recommendedArchetype as string}</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {((recs.recommendations as Record<string, unknown>[]) || []).map((r) => (
                  <div
                    key={r.player_id as string}
                    className="rounded-lg border border-[var(--border)] p-3 text-sm"
                  >
                    <p className="font-medium">{r.name as string}</p>
                    <p className="text-[var(--muted)]">{r.club as string}</p>
                    <p className="text-xs text-pitch-500">+{r.estimatedImprovement as number} est.</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{r.why as string}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrioPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <TrioContent />
    </Suspense>
  );
}
