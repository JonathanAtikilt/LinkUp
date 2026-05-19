"use client";

import { useCallback, useEffect, useState } from "react";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type PlayerSummary } from "@/lib/api";

const FORMATIONS: Record<string, string[]> = {
  "4-3-3": ["GK", "LB", "CB1", "CB2", "RB", "DM", "CM", "AM", "LW", "ST", "RW"],
  "4-2-3-1": ["GK", "LB", "CB1", "CB2", "RB", "DM1", "DM2", "AM", "LW", "ST", "RW"],
  "3-5-2": ["GK", "CB1", "CB2", "CB3", "LWB", "RWB", "DM", "CM", "AM", "ST1", "ST2"],
};

export default function TeamPage() {
  const { players, findByName } = usePlayers();
  const [formation, setFormation] = useState("4-3-3");
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({});
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  const slotList = FORMATIONS[formation] || FORMATIONS["4-3-3"];

  useEffect(() => {
    setSlots({});
    setResult(null);
  }, [formation]);

  const assignPlayer = (p: PlayerSummary) => {
    if (!activeSlot) return;
    setSlots((prev) => ({ ...prev, [activeSlot]: p }));
    setActiveSlot(null);
  };

  const analyze = useCallback(async () => {
    if (!slotList.every((s) => slots[s])) return;
    setLoading(true);
    const playerMap: Record<string, string> = {};
    slotList.forEach((s) => {
      if (slots[s]) playerMap[s] = slots[s]!.player_id;
    });
    try {
      const r = await api.analyzeTeam(formation, playerMap);
      setResult(r);
    } finally {
      setLoading(false);
    }
  }, [slots, formation, slotList]);

  useEffect(() => {
    if (slotList.every((s) => slots[s])) analyze();
  }, [slots, analyze, slotList]);

  const breakdown = (result?.breakdown as Record<string, number>) || {};

  const loadArsenalDemo = () => {
    const demo: Record<string, string> = {
      GK: "David Raya",
      LB: "Riccardo Calafiori",
      CB1: "William Saliba",
      CB2: "Gabriel Magalhães",
      RB: "Jurrien Timber",
      DM: "Declan Rice",
      DM1: "Declan Rice",
      DM2: "Moisés Caicedo",
      CM: "Martin Ødegaard",
      AM: "Martin Zubimendi",
      LW: "Eberechi Eze",
      ST: "Viktor Gyökeres",
      RW: "Bukayo Saka",
      CB3: "Virgil van Dijk",
      LWB: "Riccardo Calafiori",
      RWB: "Jurrien Timber",
      ST1: "Erling Haaland",
      ST2: "Ollie Watkins",
    };
    const next: Record<string, PlayerSummary | null> = {};
    slotList.forEach((slot) => {
      const name = demo[slot];
      if (name) next[slot] = findByName(name) || null;
    });
    setSlots(next);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Team Compatibility Builder</h1>
          <p className="mt-1 text-[var(--muted)]">
            Click a formation slot, assign a player from search, then run ML team analysis.
          </p>
        </div>
        <button type="button" className="btn-secondary text-sm" onClick={loadArsenalDemo}>
          Load demo lineup
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.keys(FORMATIONS).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFormation(f)}
            className={formation === f ? "btn-primary" : "btn-secondary"}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="card">
          <p className="mb-4 text-sm text-[var(--muted)]">
            Formation board — {formation} ({slotList.length} slots)
          </p>
          <div className="flex flex-wrap gap-2">
            {slotList.map((slot) => (
              <SlotButton
                key={slot}
                label={slot}
                player={slots[slot] ?? null}
                active={activeSlot === slot}
                onClick={() => setActiveSlot(slot)}
              />
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-[var(--muted)]">
            Select a slot, then search below to assign.
          </p>
        </div>

        <div>
          {activeSlot && (
            <div className="card mb-4">
              <p className="mb-2 text-sm">
                Assigning: <span className="font-semibold text-pitch-500">{activeSlot}</span>
              </p>
              <PlayerSearch
                players={players}
                onSelect={assignPlayer}
                placeholder="Search player..."
              />
            </div>
          )}

          {loading && <p className="text-[var(--muted)]">Analyzing team...</p>}

          {result && (
            <div className="card space-y-3">
              <p className="text-4xl font-bold text-pitch-500">
                {result.compatibilityScore as number}
              </p>
              <p className="badge">{result.tacticalIdentity as string}</p>
              <ScoreMeter label="Attack balance" score={result.attackBalance as number} />
              <ScoreMeter label="Midfield balance" score={result.midfieldBalance as number} />
              <ScoreMeter label="Defensive stability" score={result.defensiveStability as number} />
              <ScoreMeter label="Possession" score={result.possessionScore as number} />
              <ScoreMeter label="Pressing" score={result.pressingScore as number} />
              <ScoreMeter label="Transition threat" score={result.transitionThreat as number} />
              <ScoreMeter label="Role diversity" score={result.roleDiversityScore as number} />
              <p className="text-sm text-[var(--muted)]">{result.explanation as string}</p>
              <p className="text-sm">
                Strongest line: {result.strongestUnit as string} · Weakest:{" "}
                {result.weakestUnit as string}
              </p>
              <p className="text-sm text-pitch-500">
                Suggested missing archetype: {result.suggestedMissingArchetype as string}
              </p>
            </div>
          )}
        </div>
      </div>

      {Object.keys(breakdown).length > 0 && (
        <CompatibilityBreakdown breakdown={breakdown} title="Team score breakdown" />
      )}
    </div>
  );
}

function SlotButton({
  label,
  player,
  active,
  onClick,
}: {
  label: string;
  player: PlayerSummary | null;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-[80px] flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs transition ${
        active
          ? "border-pitch-500 bg-pitch-600/30"
          : player
            ? "border-pitch-600/50 bg-[#161b22]"
            : "border-dashed border-[var(--border)] bg-black/20"
      }`}
    >
      <p className="font-bold text-pitch-500">{label}</p>
      {player ? (
        <>
          <PlayerAvatar name={player.name} imageUrl={player.imageUrl} size="sm" />
          <p className="line-clamp-2 w-full text-center text-[9px] text-[var(--muted)]">{player.name}</p>
        </>
      ) : (
        <span className="text-[var(--muted)]">+</span>
      )}
    </button>
  );
}
