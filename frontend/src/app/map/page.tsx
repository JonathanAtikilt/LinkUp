"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PCAPlayerMap } from "@/components/PCAPlayerMap";
import { PlayerSearch } from "@/components/PlayerSearch";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PCAPoint, type PlayerSummary } from "@/lib/api";

function MapContent() {
  const params = useSearchParams();
  const highlight = params.get("highlight");
  const { players } = usePlayers();
  const [points, setPoints] = useState<PCAPoint[]>([]);
  const [selected, setSelected] = useState<PlayerSummary | null>(null);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);

  useEffect(() => {
    api.getPCAMap().then(setPoints);
  }, []);

  useEffect(() => {
    if (highlight && players.length) {
      const p = players.find((x) => x.player_id === highlight);
      if (p) setSelected(p);
      setHighlightIds([highlight]);
    }
  }, [highlight, players]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Interactive PCA Map</h1>
        <p className="mt-1 text-[var(--muted)]">
          Click a point to open Player DNA. Duo/trio highlights can be wired from other pages.
        </p>
      </div>
      <div className="max-w-md">
        <PlayerSearch
          players={players}
          onSelect={(p) => {
            setSelected(p);
            setHighlightIds([p.player_id]);
          }}
          placeholder="Find player on map..."
        />
      </div>
      <PCAPlayerMap
        points={points}
        highlightIds={highlightIds}
        selectedId={selected?.player_id}
        onSelect={(pt) => {
          const pl = players.find((x) => x.player_id === pt.player_id);
          if (pl) setSelected(pl);
          setHighlightIds([pt.player_id]);
          window.history.replaceState(null, "", `/map?highlight=${encodeURIComponent(pt.player_id)}`);
        }}
      />
      {selected && (
        <p className="text-sm text-[var(--muted)]">
          Selected: <span className="text-white">{selected.name}</span> —{" "}
          <a className="text-pitch-500 hover:underline" href={`/dna?id=${selected.player_id}`}>
            Open DNA
          </a>
        </p>
      )}
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<p>Loading map...</p>}>
      <MapContent />
    </Suspense>
  );
}
