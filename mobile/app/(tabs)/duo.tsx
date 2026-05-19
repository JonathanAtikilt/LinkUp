import { useLocalSearchParams, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Card, ScoreMeter, SectionTitle } from "@/components/ui";
import { colors, spacing } from "@/constants/theme";
import { api, type PlayerSummary } from "@/lib/api";
import { usePlayers } from "@/hooks/usePlayers";

export default function DuoScreen() {
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const { players, loading: loadingPlayers, findByName } = usePlayers();
  const [playerA, setPlayerA] = useState<PlayerSummary | null>(null);
  const [playerB, setPlayerB] = useState<PlayerSummary | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!players.length) return;
    if (params.a) setPlayerA(findByName(params.a) ?? null);
    if (params.b) setPlayerB(findByName(params.b) ?? null);
  }, [players, params.a, params.b, findByName]);

  const analyze = useCallback(async () => {
    if (!playerA || !playerB) return;
    setLoading(true);
    try {
      const r = await api.analyzeDuo(playerA.player_id, playerB.player_id);
      setResult(r);
    } catch (e) {
      setResult({ error: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [playerA, playerB]);

  useEffect(() => {
    if (playerA && playerB) analyze();
  }, [playerA, playerB, analyze]);

  const score = typeof result?.overallScore === "number" ? result.overallScore : null;
  const breakdown = (result?.breakdown as Record<string, number>) || {};
  const duoType = String(result?.duoType || "—");

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SectionTitle
        title="Duo Chemistry"
        subtitle="Complementarity, role coverage, and archetype synergy."
      />

      <Card>
        <Text style={styles.slotLabel}>Player A</Text>
        {loadingPlayers ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <PlayerSearch players={players} onSelect={setPlayerA} placeholder="Pick first player…" />
        )}
        {playerA ? (
          <Pressable style={styles.selected} onPress={() => router.push(`/dna/${playerA.player_id}`)}>
            <PlayerAvatar name={playerA.name} imageUrl={playerA.imageUrl} size={40} />
            <View>
              <Text style={styles.name}>{playerA.name}</Text>
              <Text style={styles.sub}>{playerA.archetype}</Text>
            </View>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.slotLabel}>Player B</Text>
        <PlayerSearch players={players} onSelect={setPlayerB} placeholder="Pick partner…" />
        {playerB ? (
          <Pressable style={styles.selected} onPress={() => router.push(`/dna/${playerB.player_id}`)}>
            <PlayerAvatar name={playerB.name} imageUrl={playerB.imageUrl} size={40} />
            <View>
              <Text style={styles.name}>{playerB.name}</Text>
              <Text style={styles.sub}>{playerB.archetype}</Text>
            </View>
          </Pressable>
        ) : null}
      </Card>

      {loading ? <ActivityIndicator color={colors.accent} style={{ marginTop: 16 }} /> : null}

      {result && !result.error ? (
        <Card>
          <Text style={styles.duoType}>{duoType}</Text>
          {score != null ? (
            <>
              <Text style={styles.score}>{Math.round(score)}</Text>
              <Text style={styles.scoreLabel}>Overall chemistry</Text>
              <ScoreMeter value={score} />
            </>
          ) : null}
          <View style={styles.breakdown}>
            {Object.entries(breakdown).map(([k, v]) => (
              <View key={k} style={styles.breakRow}>
                <Text style={styles.breakKey}>{k.replace(/([A-Z])/g, " $1")}</Text>
                <Text style={styles.breakVal}>{Math.round(v * (v <= 1 ? 100 : 1))}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {result?.error ? (
        <Text style={styles.error}>{String(result.error)}</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 },
  slotLabel: { color: colors.muted, fontSize: 12, fontWeight: "600", marginBottom: spacing.sm, textTransform: "uppercase" },
  selected: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surface,
    padding: spacing.sm,
  },
  name: { color: colors.text, fontWeight: "800", fontSize: 16 },
  sub: { color: colors.muted, fontSize: 12 },
  duoType: { color: colors.plum, fontSize: 14, fontWeight: "800", marginBottom: spacing.sm },
  score: { color: colors.accent, fontSize: 48, fontWeight: "800" },
  scoreLabel: { color: colors.muted, marginBottom: spacing.md },
  breakdown: { marginTop: spacing.lg, gap: spacing.sm },
  breakRow: { flexDirection: "row", justifyContent: "space-between" },
  breakKey: { color: colors.muted, fontSize: 13, textTransform: "capitalize" },
  breakVal: { color: colors.plum, fontWeight: "800" },
  error: { color: colors.danger },
});
