const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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

export interface PlayerDNA {
  player_id: string;
  name: string;
  club: string;
  position: string;
  archetype: string;
  imageUrl?: string;
  modelConfidence: number;
  pca: { x: number; y: number };
  radarTraits: Record<string, number>;
  tacticalProfile: Record<string, number>;
  topContributingFeatures: { feature: string; contribution: number }[];
  strengths: string[];
  weaknesses: string[];
  usingMockData?: boolean;
}

export interface PCAPoint extends PlayerSummary {
  x: number;
  y: number;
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
  getPlayers: () => fetchApi<PlayerSummary[]>("/players"),
  getPlayer: (id: string) => fetchApi<PlayerDNA>(`/players/${encodeURIComponent(id)}`),
  getSimilar: (id: string) => fetchApi<PlayerSummary[]>(`/players/${encodeURIComponent(id)}/similar`),
  getPCAMap: () => fetchApi<PCAPoint[]>("/players/map"),
  getCoaches: () => fetchApi<CoachProfile[]>("/coaches"),
  analyzeDuo: (playerA: string, playerB: string) =>
    fetchApi<Record<string, unknown>>("/duo", {
      method: "POST",
      body: JSON.stringify({ playerA, playerB }),
    }),
  analyzeTrio: (players: string[], unitType: string) =>
    fetchApi<Record<string, unknown>>("/trio", {
      method: "POST",
      body: JSON.stringify({ players, unitType }),
    }),
  analyzeTeam: (formation: string, players: Record<string, string>) =>
    fetchApi<Record<string, unknown>>("/team", {
      method: "POST",
      body: JSON.stringify({ formation, players }),
    }),
  analyzeBackFour: (players: Record<string, string>) =>
    fetchApi<Record<string, unknown>>("/unit/back-four", {
      method: "POST",
      body: JSON.stringify({ players }),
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
  recommend: (contextType: string, players: string[], unitType: string, formation?: string) =>
    fetchApi<Record<string, unknown>>("/recommend", {
      method: "POST",
      body: JSON.stringify({ contextType, players, unitType, formation: formation || "4-3-3" }),
    }),
};
