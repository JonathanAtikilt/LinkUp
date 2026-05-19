"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface Props {
  breakdown: Record<string, number>;
  title?: string;
}

const COLORS = ["#3fb950", "#58a6ff", "#d29922", "#f85149", "#a371f7", "#79c0ff"];

export function CompatibilityBreakdown({ breakdown, title = "Score Breakdown" }: Props) {
  const data = Object.entries(breakdown).map(([name, value]) => ({
    name: name.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
    value: typeof value === "number" ? value : 0,
  }));

  return (
    <div className="card">
      <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
        {title}
      </h3>
      <ResponsiveContainer width="100%" height={data.length * 36 + 20}>
        <BarChart data={data} layout="vertical" margin={{ left: 80, right: 20 }}>
          <XAxis type="number" domain={[0, 100]} tick={{ fill: "#8b949e", fontSize: 11 }} />
          <YAxis type="category" dataKey="name" tick={{ fill: "#e6edf3", fontSize: 11 }} width={75} />
          <Tooltip
            contentStyle={{ background: "#161b22", border: "1px solid #30363d" }}
            formatter={(v: number) => [`${v.toFixed(1)}`, "Score"]}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
