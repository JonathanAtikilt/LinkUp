import { router } from "expo-router";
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

const SLOTS = ["LW", "ST", "RW"] as const;

export default function FrontThreeScreen() {
  const { players, loading: loadingPlayers } = usePlayers();
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({
    LW: null,
    ST: null,
    RW: null,
  });
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  const setSlot = (key: string, p: PlayerSummary) => {
    setSlots((s) => ({ ...s, [key]: p }));
  };

  const analyze = useCallback(async () => {
    if (!SLOTS.every((k) => slots[k])) return;
    setLoading(true);
    try {
      const body: Record<string, string> = {};
      SLOTS.forEach((k) => {
        body[k] = slots[k]!.player_id;
      });
      setResult(await api.analyzeFrontThree(body));
    } catch (e) {
      setResult({ error: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [slots]);

  useEffect(() => {
    if (SLOTS.every((k) => slots[k])) analyze();
  }, [slots, analyze]);

  const score = typeof result?.overallScore === "number" ? result.overallScore : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SectionTitle
        title="Front Three Builder"
        subtitle="Goal threat, chance creation, width, and pressing as a unit."
      />

      <View style={styles.formation}>
        <View style={styles.line}>
          {(["LW", "ST", "RW"] as const).map((slot) => (
            <View key={slot} style={styles.slot}>
              <Text style={styles.slotTag}>{slot}</Text>
              {slots[slot] ? (
                <Pressable onPress={() => router.push(`/dna/${slots[slot]!.player_id}`)}>
                  <PlayerAvatar
                    name={slots[slot]!.name}
                    imageUrl={slots[slot]!.imageUrl}
                    size={52}
                  />
                  <Text style={styles.slotName} numberOfLines={1}>
                    {slots[slot]!.name.split(" ").pop()}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.emptySlot} />
              )}
            </View>
          ))}
        </View>
      </View>

      {SLOTS.map((slot) => (
        <Card key={slot}>
          <Text style={styles.slotLabel}>{slot}</Text>
          {loadingPlayers ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <PlayerSearch
              players={players}
              onSelect={(p) => setSlot(slot, p)}
              placeholder={`Select ${slot}…`}
            />
          )}
        </Card>
      ))}

      {loading ? <ActivityIndicator color={colors.accent} /> : null}

      {result && !result.error ? (
        <Card>
          {score != null ? (
            <>
              <Text style={styles.score}>{Math.round(score)}</Text>
              <Text style={styles.scoreLabel}>Unit score</Text>
              <ScoreMeter value={score} />
            </>
          ) : null}
          {["goalThreat", "chanceCreation", "widthScore", "pressingScore"].map((key) => {
            const v = result[key];
            if (typeof v !== "number") return null;
            return (
              <View key={key} style={styles.metricRow}>
                <Text style={styles.metricKey}>{key.replace(/([A-Z])/g, " $1")}</Text>
                <Text style={styles.metricVal}>{Math.round(v)}</Text>
              </View>
            );
          })}
        </Card>
      ) : null}

      {result?.error ? <Text style={styles.error}>{String(result.error)}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 },
  formation: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(0, 184, 107, 0.24)",
    backgroundColor: colors.pitchPanel,
    padding: spacing.lg,
    minHeight: 120,
    justifyContent: "center",
    shadowColor: colors.pitch700,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  line: { flexDirection: "row", justifyContent: "space-around" },
  slot: { alignItems: "center", width: 90 },
  slotTag: { color: colors.pitch700, fontSize: 11, fontWeight: "800", marginBottom: 6 },
  slotName: { color: colors.plum, fontSize: 11, fontWeight: "700", marginTop: 4, textAlign: "center" },
  emptySlot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.pitchLine,
    borderStyle: "dashed",
    backgroundColor: "rgba(255,255,255,0.42)",
  },
  slotLabel: { color: colors.muted, fontSize: 12, fontWeight: "600", marginBottom: spacing.sm, textTransform: "uppercase" },
  score: { color: colors.accent, fontSize: 42, fontWeight: "800" },
  scoreLabel: { color: colors.muted, marginBottom: spacing.md },
  metricRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.sm },
  metricKey: { color: colors.muted, textTransform: "capitalize" },
  metricVal: { color: colors.plum, fontWeight: "800" },
  error: { color: colors.danger },
});
