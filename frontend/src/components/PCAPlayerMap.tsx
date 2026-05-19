"use client";

import { useMemo, useState } from "react";
import {
  Scatter,
  ScatterChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  Cell,
} from "recharts";
import type { PCAPoint } from "@/lib/api";
import { PlayerAvatar } from "@/components/PlayerAvatar";

const ARCHETYPE_COLORS: Record<string, string> = {
  default: "#8b949e",
};

const PALETTE = [
  "#3fb950", "#58a6ff", "#d29922", "#f85149", "#a371f7",
  "#79c0ff", "#ff7b72", "#56d364", "#e3b341", "#db61a2",
  "#7ee787", "#ffa657",
];

function colorForArchetype(_arch: string, index: number) {
  return PALETTE[index % PALETTE.length];
}

interface Props {
  points: PCAPoint[];
  highlightIds?: string[];
  onSelect?: (point: PCAPoint) => void;
  selectedId?: string;
}

export function PCAPlayerMap({ points, highlightIds = [], onSelect, selectedId }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const archetypes = useMemo(
    () => Array.from(new Set(points.map((p) => p.archetype))),
    [points]
  );
  const archColor = useMemo(() => {
    const m: Record<string, string> = {};
    archetypes.forEach((a, i) => {
      m[a] = colorForArchetype(a, i);
    });
    return m;
  }, [archetypes]);

  const chartData = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        z:
          highlightIds.includes(p.player_id) || p.player_id === selectedId
            ? 400
            : hover === p.player_id
              ? 250
              : 120,
      })),
    [points, highlightIds, selectedId, hover]
  );

  return (
    <div className="card">
      <h3 className="mb-2 text-lg font-semibold">Premier League Player PCA Map</h3>
      <p className="mb-4 text-sm text-[var(--muted)]">
        All players projected via PCA. Color-coded by ML archetype.
      </p>
      <ResponsiveContainer width="100%" height={420}>
        <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
          <XAxis type="number" dataKey="x" name="PC1" tick={{ fill: "#8b949e" }} />
          <YAxis type="number" dataKey="y" name="PC2" tick={{ fill: "#8b949e" }} />
          <ZAxis type="number" dataKey="z" range={[60, 400]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ payload }) => {
              if (!payload?.[0]) return null;
              const p = payload[0].payload as PCAPoint;
              return (
                <div className="flex max-w-xs items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 text-sm shadow-lg">
                  <PlayerAvatar name={p.name} imageUrl={p.imageUrl} size="md" position={p.position} />
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-[var(--muted)]">{p.club} · {p.position}</p>
                    <p className="badge mt-1">{p.archetype}</p>
                  </div>
                </div>
              );
            }}
          />
          <Scatter
            name="Players"
            data={chartData}
            fill="#3fb950"
            onClick={(d) => onSelect?.(d as PCAPoint)}
            onMouseEnter={(d) => setHover((d as PCAPoint).player_id)}
            onMouseLeave={() => setHover(null)}
          >
            {chartData.map((p) => {
              const highlighted = highlightIds.includes(p.player_id);
              const selected = p.player_id === selectedId;
              return (
                <Cell
                  key={p.player_id}
                  fill={archColor[p.archetype] || ARCHETYPE_COLORS.default}
                  fillOpacity={highlighted || selected || hover === p.player_id ? 1 : 0.55}
                  stroke={highlighted || selected ? "#fff" : undefined}
                  strokeWidth={highlighted || selected ? 2 : 0}
                />
              );
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      <div className="mt-4 flex flex-wrap gap-2">
        {archetypes.slice(0, 8).map((a) => (
          <span key={a} className="flex items-center gap-1 text-xs text-[var(--muted)]">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: archColor[a] }}
            />
            {a}
          </span>
        ))}
      </div>
    </div>
  );
}
