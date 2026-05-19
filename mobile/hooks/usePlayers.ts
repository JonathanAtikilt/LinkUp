import { useCallback, useEffect, useState } from "react";
import { api, findPlayerByName, type PlayerSummary } from "@/lib/api";

export function usePlayers() {
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getPlayers()
      .then(setPlayers)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const findByName = useCallback(
    (name: string) => findPlayerByName(players, name),
    [players]
  );

  return { players, loading, error, findByName };
}
