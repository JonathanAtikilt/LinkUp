interface Props {
  label: string;
  score: number;
  max?: number;
}

export function ScoreMeter({ label, score, max = 100 }: Props) {
  const pct = Math.min(100, Math.max(0, (score / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-[var(--muted)]">{label}</span>
        <span className="font-semibold text-pitch-500">{Math.round(score)}</span>
      </div>
      <div className="score-meter">
        <div className="score-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
