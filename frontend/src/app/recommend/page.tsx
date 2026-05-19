"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerCard } from "@/components/PlayerCard";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerSummary } from "@/lib/api";

function RecommendContent() {
  const params = useSearchParams();
  const forName = params.get("for");
  const { players, findByName } = usePlayers();
  const [anchor, setAnchor] = useState<PlayerSummary | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (forName && players.length) {
      const p = findByName(forName);
      if (p) setAnchor(p);
    }
  }, [forName, players, findByName]);

  useEffect(() => {
    if (!anchor) return;
    api
      .recommend("duo", [anchor.player_id], "midfield")
      .then(setResult)
      .catch(() => setResult(null));
  }, [anchor]);

  const recs = (result?.recommendations as Record<string, unknown>[]) || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Missing Piece Finder</h1>
        <p className="mt-1 text-[var(--muted)]">
          Pick a focal player — we recommend partners that fill tactical gaps (ML gap-fill score).
        </p>
      </div>

      <div className="max-w-md">
        <PlayerSearch
          players={players}
          onSelect={setAnchor}
          placeholder="e.g. Erling Haaland..."
        />
      </div>

      {anchor && <PlayerCard player={anchor} onRemove={() => setAnchor(null)} />}

      {result && (
        <div className="card space-y-4">
          <p className="text-sm text-red-400">{result.problem as string}</p>
          <p>
            Recommended archetype:{" "}
            <span className="badge">{result.recommendedArchetype as string}</span>
          </p>
          <h3 className="font-semibold">Top fits</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {recs.map((r) => (
              <div
                key={r.player_id as string}
                className="flex gap-3 rounded-lg border border-[var(--border)] p-3 text-sm"
              >
                <PlayerAvatar name={r.name as string} imageUrl={r.imageUrl as string | undefined} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.name as string}</p>
                  <p className="text-[var(--muted)]">{r.club as string}</p>
                  <p className="badge mt-1 text-[10px]">{r.archetype as string}</p>
                  <p className="mt-2 text-xs text-[var(--muted)]">{r.why as string}</p>
                  <p className="mt-1 text-xs text-pitch-500">
                    Fill score {r.fillScore as number} · est. +{r.estimatedImprovement as number}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RecommendPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <RecommendContent />
    </Suspense>
  );
}
