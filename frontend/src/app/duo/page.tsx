"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerCard } from "@/components/PlayerCard";
import { PlayerSearch } from "@/components/PlayerSearch";
import { RadarChart } from "@/components/RadarChart";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerDNA, type PlayerSummary } from "@/lib/api";

function DuoContent() {
  const params = useSearchParams();
  const { players, findByName } = usePlayers();
  const [a, setA] = useState<PlayerSummary | null>(null);
  const [b, setB] = useState<PlayerSummary | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [radarA, setRadarA] = useState<PlayerDNA | null>(null);
  const [radarB, setRadarB] = useState<PlayerDNA | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const pa = params.get("a");
    const pb = params.get("b");
    if (pa && players.length) setA(findByName(pa) || null);
    if (pb && players.length) setB(findByName(pb) || null);
  }, [params, players, findByName]);

  const analyze = useCallback(async () => {
    if (!a || !b) return;
    setLoading(true);
    try {
      const [duo, dnaA, dnaB] = await Promise.all([
        api.analyzeDuo(a.player_id, b.player_id),
        api.getPlayer(a.player_id),
        api.getPlayer(b.player_id),
      ]);
      setResult(duo);
      setRadarA(dnaA);
      setRadarB(dnaB);
    } finally {
      setLoading(false);
    }
  }, [a, b]);

  useEffect(() => {
    if (a && b) analyze();
  }, [a, b, analyze]);

  const breakdown = (result?.breakdown as Record<string, number>) || {};

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Duo Chemistry</h1>
        <p className="mt-1 text-[var(--muted)]">
          Complementarity, role coverage, archetype synergy — not just cosine similarity.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm text-[var(--muted)]">Player A</p>
          {a ? (
            <PlayerCard player={a} onRemove={() => setA(null)} />
          ) : (
            <PlayerSearch players={players} onSelect={setA} selectedIds={b ? [b.player_id] : []} />
          )}
        </div>
        <div>
          <p className="mb-2 text-sm text-[var(--muted)]">Player B</p>
          {b ? (
            <PlayerCard player={b} onRemove={() => setB(null)} />
          ) : (
            <PlayerSearch
              players={players}
              onSelect={setB}
              selectedIds={a ? [a.player_id] : []}
            />
          )}
        </div>
      </div>

      {loading && <p className="text-[var(--muted)]">Computing duo chemistry...</p>}

      {result && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <div className="text-center">
              <p className="text-5xl font-bold text-pitch-500">
                {result.compatibilityScore as number}
              </p>
              <p className="text-sm text-[var(--muted)]">Compatibility Score</p>
              <span className="badge mt-2">{result.duoType as string}</span>
            </div>
            <ScoreMeter label="Complementarity" score={result.complementarityScore as number} />
            <ScoreMeter label="Similarity" score={result.similarityScore as number} />
            <ScoreMeter label="Role overlap" score={result.roleOverlapScore as number} />
            <p className="text-sm text-[var(--muted)]">{result.explanation as string}</p>
            <p className="text-sm">
              <span className="text-pitch-500">Best system:</span>{" "}
              {result.bestTacticalSystem as string}
            </p>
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
                <h4 className="font-semibold text-red-400">Risks</h4>
                <ul className="list-disc pl-4 text-[var(--muted)]">
                  {(result.risks as string[])?.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {Object.keys(breakdown).length > 0 && (
            <CompatibilityBreakdown breakdown={breakdown} title="Duo score breakdown" />
          )}

          {radarA && radarB && (
            <div className="card lg:col-span-2">
              <h3 className="mb-2 font-semibold">Trait comparison</h3>
              <RadarChart
                data={radarA.radarTraits}
                compare={radarB.radarTraits}
                compareLabel={radarB.name}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DuoPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <DuoContent />
    </Suspense>
  );
}
