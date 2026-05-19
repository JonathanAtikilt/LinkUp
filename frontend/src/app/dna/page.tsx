"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerAvatar, PlayerVisualCard } from "@/components/PlayerAvatar";
import { RadarChart } from "@/components/RadarChart";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerDNA, type PlayerSummary } from "@/lib/api";

export interface SimilarPlayer extends PlayerSummary {
  similarity: number;
}

function PlayerDNAContent() {
  const params = useSearchParams();
  const idParam = params.get("id");
  const { players, loading: playersLoading } = usePlayers();
  const [selected, setSelected] = useState<PlayerSummary | null>(null);
  const [dna, setDna] = useState<PlayerDNA | null>(null);
  const [similar, setSimilar] = useState<SimilarPlayer[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (idParam && players.length) {
      const p = players.find((x) => x.player_id === idParam);
      if (p) setSelected(p);
    }
  }, [idParam, players]);

  useEffect(() => {
    if (!selected) return;
    setLoading(true);
    Promise.all([
      api.getPlayer(selected.player_id),
      api.getSimilar(selected.player_id),
    ])
      .then(([d, s]) => {
        setDna(d);
        setSimilar(s as SimilarPlayer[]);
      })
      .finally(() => setLoading(false));
  }, [selected]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Player DNA Finder</h1>
        <p className="mt-1 text-[var(--muted)]">
          ML archetype, feature contributions, radar traits, and similar players.
        </p>
      </div>

      {!playersLoading && (
        <PlayerSearch players={players} onSelect={setSelected} />
      )}

      {loading && <p className="text-[var(--muted)]">Analyzing player DNA...</p>}

      {dna && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            {dna.usingMockData && (
              <p className="rounded border border-amber-600/50 bg-amber-900/20 p-2 text-xs text-amber-200">
                Using bundled synthetic data — replace <code>backend/data/players.csv</code> with your
                real EPL extract for production.
              </p>
            )}
            <div className="max-w-md">
              <PlayerVisualCard
                name={dna.name}
                club={dna.club}
                position={dna.position}
                archetype={dna.archetype}
                imageUrl={dna.imageUrl}
                size="xl"
              />
            </div>
            <ScoreMeter label="Model confidence" score={dna.modelConfidence} />
            <div>
              <h3 className="mb-2 text-sm font-semibold uppercase text-[var(--muted)]">
                Why this archetype?
              </h3>
              <ul className="space-y-1 text-sm">
                {dna.topContributingFeatures.map((f) => (
                  <li key={f.feature} className="flex justify-between">
                    <span>{f.feature.replace(/_/g, " ")}</span>
                    <span className="font-mono text-pitch-500">{f.contribution}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <h4 className="mb-1 font-semibold text-pitch-500">Strengths</h4>
                <ul className="list-inside list-disc text-[var(--muted)]">
                  {dna.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="mb-1 font-semibold text-red-400">Weaknesses</h4>
                <ul className="list-inside list-disc text-[var(--muted)]">
                  {dna.weaknesses.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-xs text-[var(--muted)]">
              PCA: ({dna.pca.x}, {dna.pca.y})
            </p>
            <Link href={`/map?highlight=${encodeURIComponent(dna.player_id)}`} className="text-sm text-pitch-500 hover:underline">
              View on PCA map →
            </Link>
          </div>

          <div className="card">
            <h3 className="mb-2 font-semibold">Normalized per-90 traits</h3>
            <RadarChart data={dna.radarTraits} />
          </div>

          <div className="card lg:col-span-2">
            <h3 className="mb-4 font-semibold">Similar players</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((s) => (
                <button
                  key={s.player_id}
                  type="button"
                  onClick={() =>
                    setSelected(
                      players.find((p) => p.player_id === s.player_id) || null
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-lg border border-[var(--border)] p-3 text-left hover:border-pitch-600"
                >
                  <PlayerAvatar name={s.name} imageUrl={s.imageUrl} size="md" position={s.position} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.name}</p>
                    <p className="truncate text-xs text-[var(--muted)]">{s.club}</p>
                    <span className="badge mt-1 text-[10px]">{s.archetype}</span>
                  </div>
                  <span className="shrink-0 text-xs text-pitch-500">{s.similarity}%</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlayerDNAPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <PlayerDNAContent />
    </Suspense>
  );
}
