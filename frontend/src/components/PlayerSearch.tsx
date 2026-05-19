"use client";

import { useMemo, useState } from "react";
import type { PlayerSummary } from "@/lib/api";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { Search } from "lucide-react";

interface Props {
  players: PlayerSummary[];
  onSelect: (player: PlayerSummary) => void;
  placeholder?: string;
  selectedIds?: string[];
}

export function PlayerSearch({
  players,
  onSelect,
  placeholder = "Search players...",
  selectedIds = [],
}: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return players.slice(0, 16);
    return players
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.club.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q) ||
          p.archetype.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [players, query]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
      <input
        className="input pl-10"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        placeholder={placeholder}
      />
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 mt-2 max-h-80 w-full overflow-auto rounded-lg border border-[var(--border)] bg-[#07110c]/95 shadow-2xl shadow-black/40 backdrop-blur">
          {filtered.map((p) => (
            <li key={p.player_id}>
              <button
                type="button"
                disabled={selectedIds.includes(p.player_id)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-white/5 disabled:opacity-40"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(p);
                  setQuery("");
                  setOpen(false);
                }}
              >
                <PlayerAvatar name={p.name} imageUrl={p.imageUrl} size="sm" position={p.position} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">
                    {p.club} · {p.position}
                  </span>
                </span>
                <span className="badge shrink-0 text-[10px]">{p.archetype}</span>
              </button>
            </li>
          ))}
          <li className="border-t border-white/10 px-3 py-2 text-xs text-[var(--muted)]">
            Showing {filtered.length} of {players.length} Premier League players
          </li>
        </ul>
      )}
    </div>
  );
}
