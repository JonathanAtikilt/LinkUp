"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CompatibilityBreakdown } from "@/components/CompatibilityBreakdown";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ScoreMeter } from "@/components/ScoreMeter";
import { usePlayers } from "@/hooks/usePlayers";
import { api, type CoachProfile, type PlayerSummary } from "@/lib/api";

const FORMATIONS: Record<string, string[]> = {
  "4-3-3": ["GK", "LB", "CB1", "CB2", "RB", "DM", "CM", "AM", "LW", "ST", "RW"],
  "4-2-3-1": ["GK", "LB", "CB1", "CB2", "RB", "DM1", "DM2", "AM", "LW", "ST", "RW"],
  "3-5-2": ["GK", "CB1", "CB2", "CB3", "LWB", "RWB", "DM", "CM", "AM", "ST1", "ST2"],
};

export default function CoachFitPage() {
  const { players } = usePlayers();
  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [coachId, setCoachId] = useState("pep");
  const [formation, setFormation] = useState("4-3-3");
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({});
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  const slotList = FORMATIONS[formation] || FORMATIONS["4-3-3"];

  useEffect(() => {
    api.getCoaches().then(setCoaches);
  }, []);

  useEffect(() => {
    setSlots({});
    setResult(null);
  }, [formation]);

  const assign = (p: PlayerSummary) => {
    if (!activeSlot) return;
    setSlots((prev) => ({ ...prev, [activeSlot]: p }));
    setActiveSlot(null);
  };

  const analyze = useCallback(async () => {
    if (!slotList.every((s) => slots[s])) return;
    setLoading(true);
    const body: Record<string, string> = {};
    slotList.forEach((s) => {
      if (slots[s]) body[s] = slots[s]!.player_id;
    });
    try {
      const r = await api.analyzeCoachFit(coachId, formation, body);
      setResult(r);
    } finally {
      setLoading(false);
    }
  }, [slots, formation, coachId, slotList]);

  useEffect(() => {
    if (slotList.every((s) => slots[s])) analyze();
  }, [slots, analyze, slotList]);

  const coach = coaches.find((c) => c.coachId === coachId);
  const breakdown: Record<string, number> = result
    ? {
        formationFit: result.formationFit as number,
        styleFit: result.styleFit as number,
        archetypeFit: result.archetypeFit as number,
        pressingFit: result.pressingFit as number,
        possessionFit: result.possessionFit as number,
        transitionFit: result.transitionFit as number,
        defensiveFit: result.defensiveFit as number,
      }
    : {};

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Coach–Team Compatibility</h1>
        <p className="mt-1 max-w-2xl text-[var(--muted)]">
          Compare aggregated squad traits and archetypes to a coach profile. Scores are derived from
          mean normalized vectors — not static copy.
        </p>
        <Link href="/team" className="mt-2 inline-block text-sm text-pitch-500 hover:underline">
          ← Classic team builder
        </Link>
      </div>

      <div className="flex flex-wrap gap-4">
        <div>
          <label className="mb-1 block text-xs text-[var(--muted)]">Coach</label>
          <select
            className="input max-w-xs"
            value={coachId}
            onChange={(e) => {
              setCoachId(e.target.value);
              setResult(null);
            }}
          >
            {coaches.map((c) => (
              <option key={c.coachId} value={c.coachId}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--muted)]">Formation</label>
          <div className="flex flex-wrap gap-2">
            {Object.keys(FORMATIONS).map((f) => (
              <button
                key={f}
                type="button"
                className={formation === f ? "btn-primary" : "btn-secondary"}
                onClick={() => setFormation(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {coach && (
        <div className="card text-sm text-[var(--muted)]">
          <p className="font-medium text-white">{coach.tacticalStyle}</p>
          <p className="mt-2">Preferred: {coach.preferredFormations.join(", ")}</p>
        </div>
      )}

      <div className="card">
        <p className="mb-3 text-sm text-[var(--muted)]">Starting XI — click slot then search</p>
        <div className="flex flex-wrap gap-2">
          {slotList.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setActiveSlot(slot)}
              className={`flex min-w-[76px] flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs ${
                activeSlot === slot ? "border-pitch-500 bg-pitch-600/20" : "border-[var(--border)]"
              }`}
            >
              <span className="font-bold text-pitch-500">{slot}</span>
              {slots[slot] ? (
                <>
                  <PlayerAvatar name={slots[slot]!.name} imageUrl={slots[slot]!.imageUrl} size="sm" />
                  <span className="line-clamp-2 text-center text-[9px] text-[var(--muted)]">
                    {slots[slot]!.name}
                  </span>
                </>
              ) : (
                <span className="text-[var(--muted)]">+</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {activeSlot && (
        <div className="card max-w-md">
          <p className="mb-2 text-sm">
            Slot <span className="text-pitch-500">{activeSlot}</span>
          </p>
          <PlayerSearch players={players} onSelect={assign} />
        </div>
      )}

      {loading && <p className="text-[var(--muted)]">Computing coach fit…</p>}

      {result && (
        <div className="space-y-6">
          <div className="card space-y-3">
            <p className="text-4xl font-bold text-pitch-500">{result.teamCompatibilityScore as number}</p>
            <p className="text-lg text-white">{result.coachName as string}</p>
            <p className="text-sm text-[var(--muted)]">{result.bestTacticalFit as string}</p>
            <ScoreMeter label="Formation fit" score={result.formationFit as number} />
            <ScoreMeter label="Style fit" score={result.styleFit as number} />
            <ScoreMeter label="Archetype fit" score={result.archetypeFit as number} />
            <ScoreMeter label="Pressing fit" score={result.pressingFit as number} />
            <ScoreMeter label="Possession fit" score={result.possessionFit as number} />
            <ScoreMeter label="Transition fit" score={result.transitionFit as number} />
            <ScoreMeter label="Defensive fit" score={result.defensiveFit as number} />
            <p className="text-sm text-[var(--muted)]">{result.explanation as string}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="card">
              <h3 className="mb-2 font-semibold text-pitch-500">What this coach would like</h3>
              <ul className="list-disc space-y-1 pl-4 text-sm text-[var(--muted)]">
                {(result.strengths as string[]).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3 className="mb-2 font-semibold text-red-400">What this coach would change</h3>
              <ul className="list-disc space-y-1 pl-4 text-sm text-[var(--muted)]">
                {(result.risks as string[]).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card">
            <h3 className="mb-2 font-semibold">Recommended adjustments</h3>
            <ul className="list-decimal space-y-1 pl-5 text-sm text-[var(--muted)]">
              {(result.recommendedAdjustments as string[]).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <h4 className="mt-4 text-sm font-semibold text-pitch-500">Missing profiles</h4>
            <ul className="mt-1 list-disc pl-4 text-sm text-[var(--muted)]">
              {(result.missingProfiles as string[]).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>

          {Object.keys(breakdown).length > 0 && (
            <CompatibilityBreakdown breakdown={breakdown} title="Tactical fit breakdown" />
          )}
        </div>
      )}
    </div>
  );
}
