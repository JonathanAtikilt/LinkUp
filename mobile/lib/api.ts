import Constants from "expo-constants";

/** iOS Simulator → host machine; physical device → set EXPO_PUBLIC_API_URL to your LAN IP. */
function resolveApiBase(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, "");
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:8000`;
  }
  return "http://127.0.0.1:8000";
}

export const API_BASE = resolveApiBase();

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `API error ${res.status}`);
  }
  return res.json();
}

export interface KeyTraits {
  goals_p90?: number;
  xg_p90?: number;
  key_passes_p90?: number;
  progressive_passes_p90?: number;
  tackles_p90?: number;
  pressures_p90?: number;
}

export interface PlayerSummary {
  player_id: string;
  name: string;
  club: string;
  position: string;
  archetype: string;
  imageUrl?: string;
  keyTraits?: KeyTraits;
}

export interface PlayerDNA extends PlayerSummary {
  modelConfidence: number;
  pca: { x: number; y: number };
  radarTraits: Record<string, number>;
  tacticalProfile: Record<string, number>;
  topContributingFeatures: { feature: string; contribution: number }[];
  strengths: string[];
  weaknesses: string[];
}

export interface CoachProfile {
  coachId: string;
  name: string;
  preferredFormations: string[];
  tacticalStyle: string;
  requiredTraits: Record<string, number>;
  preferredArchetypes: string[];
  riskFactors: string[];
}

export const api = {
  health: () => fetchApi<{ status: string; players: number }>("/health"),
  getPlayers: () => fetchApi<PlayerSummary[]>("/players"),
  getPlayer: (id: string) => fetchApi<PlayerDNA>(`/players/${encodeURIComponent(id)}`),
  getSimilar: (id: string) =>
    fetchApi<PlayerSummary[]>(`/players/${encodeURIComponent(id)}/similar`),
  getCoaches: () => fetchApi<CoachProfile[]>("/coaches"),
  analyzeDuo: (playerA: string, playerB: string) =>
    fetchApi<Record<string, unknown>>("/duo", {
      method: "POST",
      body: JSON.stringify({ playerA, playerB }),
    }),
  analyzeFrontThree: (players: Record<string, string>) =>
    fetchApi<Record<string, unknown>>("/unit/front-three", {
      method: "POST",
      body: JSON.stringify({ players }),
    }),
  analyzeCoachFit: (coachId: string, formation: string, players: Record<string, string>) =>
    fetchApi<Record<string, unknown>>("/coach-fit", {
      method: "POST",
      body: JSON.stringify({ coachId, formation, players }),
    }),
};

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ø/g, "o")
    .trim();
}

export function findPlayerByName(players: PlayerSummary[], name: string): PlayerSummary | undefined {
  const n = normalizeName(name);
  return (
    players.find((p) => normalizeName(p.name) === n) ||
    players.find((p) => normalizeName(p.name).includes(n)) ||
    players.find((p) => n.includes(normalizeName(p.name)))
  );
}
