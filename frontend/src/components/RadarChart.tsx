"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RechartsRadar,
  ResponsiveContainer,
  Legend,
} from "recharts";

const FEATURE_LABELS: Record<string, string> = {
  goals_p90: "Goals",
  assists_p90: "Assists",
  xg_p90: "xG",
  xa_p90: "xA",
  shots_p90: "Shots",
  key_passes_p90: "Key Pass",
  progressive_passes_p90: "Prog Pass",
  progressive_carries_p90: "Prog Carry",
  tackles_p90: "Tackles",
  interceptions_p90: "Intercept",
  pressures_p90: "Pressures",
  pass_completion: "Pass %",
  dribbles_p90: "Dribbles",
  aerial_wins_p90: "Aerial",
  crosses_p90: "Crosses",
  through_balls_p90: "Through",
  touches_in_box_p90: "Box Touch",
  recoveries_p90: "Recoveries",
};

interface Props {
  data: Record<string, number>;
  compare?: Record<string, number>;
  compareLabel?: string;
}

export function RadarChart({ data, compare, compareLabel = "Compare" }: Props) {
  const keys = Object.keys(data);
  const chartData = keys.map((k) => ({
    trait: FEATURE_LABELS[k] || k,
    player: Math.max(0, data[k] + 2) / 4,
    compare: compare ? Math.max(0, compare[k] + 2) / 4 : undefined,
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <RechartsRadar data={chartData}>
        <PolarGrid stroke="#30363d" />
        <PolarAngleAxis dataKey="trait" tick={{ fill: "#8b949e", fontSize: 10 }} />
        <PolarRadiusAxis angle={30} domain={[0, 1]} tick={false} />
        <Radar name="Player" dataKey="player" stroke="#3fb950" fill="#3fb950" fillOpacity={0.35} />
        {compare && (
          <Radar
            name={compareLabel}
            dataKey="compare"
            stroke="#58a6ff"
            fill="#58a6ff"
            fillOpacity={0.2}
          />
        )}
        <Legend />
      </RechartsRadar>
    </ResponsiveContainer>
  );
}
