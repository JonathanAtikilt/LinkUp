"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type PlayerSummary } from "@/lib/api";

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ø/g, "o")
    .trim();
}

export function usePlayers() {
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPlayers()
      .then(setPlayers)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const findByName = useMemo(
    () => (name: string) => {
      const n = normalize(name);
      const tokens = n.split(/\s+/).filter(Boolean);
      return (
        players.find((p) => normalize(p.name) === n) ||
        players.find((p) => normalize(p.name).includes(n)) ||
        players.find((p) => n.includes(normalize(p.name))) ||
        players.find((p) => tokens.every((token) => normalize(p.name).includes(token)))
      );
    },
    [players]
  );

  return { players, loading, error, findByName };
}
