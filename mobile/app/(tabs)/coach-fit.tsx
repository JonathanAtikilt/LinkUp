import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Card, ScoreMeter, SectionTitle } from "@/components/ui";
import { colors, spacing } from "@/constants/theme";
import { api, type CoachProfile, type PlayerSummary } from "@/lib/api";
import { usePlayers } from "@/hooks/usePlayers";

const FORMATION = "4-3-3";
const SLOTS = ["GK", "LB", "CB1", "CB2", "RB", "DM", "CM", "AM", "LW", "ST", "RW"];

export default function CoachFitScreen() {
  const { players, loading: loadingPlayers } = usePlayers();
  const [coaches, setCoaches] = useState<CoachProfile[]>([]);
  const [coachId, setCoachId] = useState("pep");
  const [slots, setSlots] = useState<Record<string, PlayerSummary | null>>({});
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getCoaches().then(setCoaches).catch(() => {});
  }, []);

  const filled = SLOTS.filter((s) => slots[s]).length;

  const analyze = useCallback(async () => {
    if (filled < 8) return;
    setLoading(true);
    try {
      const body: Record<string, string> = {};
      SLOTS.forEach((s) => {
        if (slots[s]) body[s] = slots[s]!.player_id;
      });
      setResult(await api.analyzeCoachFit(coachId, FORMATION, body));
    } catch (e) {
      setResult({ error: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, [slots, coachId, filled]);

  useEffect(() => {
    if (filled >= 8) analyze();
  }, [filled, analyze]);

  const coach = coaches.find((c) => c.coachId === coachId);
  const score = typeof result?.overallFitScore === "number" ? result.overallFitScore : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SectionTitle
        title="Coach Fit"
        subtitle="Match a manager's tactical profile to your XI."
      />

      <Card>
        <Text style={styles.label}>Coach</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.coachRow}>
          {coaches.map((c) => (
            <Pressable
              key={c.coachId}
              style={[styles.coachChip, coachId === c.coachId && styles.coachChipActive]}
              onPress={() => setCoachId(c.coachId)}
            >
              <Text style={[styles.coachName, coachId === c.coachId && styles.coachNameActive]}>
                {c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {coach ? (
          <Text style={styles.coachStyle}>{coach.tacticalStyle}</Text>
        ) : null}
        <Text style={styles.hint}>
          Fill at least 8 of 11 slots ({filled}/11)
        </Text>
      </Card>

      {SLOTS.slice(0, 6).map((slot) => (
        <Card key={slot}>
          <Text style={styles.label}>{slot}</Text>
          {loadingPlayers ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <PlayerSearch
              players={players}
              onSelect={(p) => setSlots((s) => ({ ...s, [slot]: p }))}
              placeholder={`${slot}…`}
            />
          )}
          {slots[slot] ? (
            <Text style={styles.picked}>{slots[slot]!.name}</Text>
          ) : null}
        </Card>
      ))}

      <Pressable style={styles.moreBtn} onPress={() => {}}>
        <Text style={styles.moreText}>+ Add remaining slots in full app</Text>
      </Pressable>

      {loading ? <ActivityIndicator color={colors.accent} /> : null}

      {result && !result.error ? (
        <Card>
          {score != null ? (
            <>
              <Text style={styles.score}>{Math.round(score)}</Text>
              <Text style={styles.scoreLabel}>Overall fit</Text>
              <ScoreMeter value={score} />
            </>
          ) : null}
          {Array.isArray(result.strengths) && result.strengths.length > 0 ? (
            <View style={styles.listBlock}>
              <Text style={styles.listTitle}>Strengths</Text>
              {(result.strengths as string[]).slice(0, 4).map((s) => (
                <Text key={s} style={styles.listItem}>• {s}</Text>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      {result?.error ? <Text style={styles.error}>{String(result.error)}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  label: { color: colors.muted, fontSize: 12, fontWeight: "600", marginBottom: spacing.sm, textTransform: "uppercase" },
  coachRow: { flexDirection: "row", marginBottom: spacing.sm },
  coachChip: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSolid,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
  },
  coachChipActive: { borderColor: colors.accent, backgroundColor: colors.mintSoft },
  coachName: { color: colors.muted, fontSize: 13 },
  coachNameActive: { color: colors.plum, fontWeight: "800" },
  coachStyle: { color: colors.muted, fontSize: 13, marginTop: spacing.sm },
  hint: { color: colors.mutedDark, fontSize: 12, marginTop: spacing.md },
  picked: {
    alignSelf: "flex-start",
    color: colors.plum,
    marginTop: spacing.sm,
    fontWeight: "700",
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  moreBtn: { alignItems: "center", padding: spacing.md },
  moreText: { color: colors.accent, fontSize: 13, fontWeight: "800" },
  score: { color: colors.accent, fontSize: 42, fontWeight: "800" },
  scoreLabel: { color: colors.muted, marginBottom: spacing.md },
  listBlock: { marginTop: spacing.lg },
  listTitle: { color: colors.plum, fontWeight: "800", marginBottom: spacing.sm },
  listItem: { color: colors.muted, fontSize: 13, marginBottom: 4 },
  error: { color: colors.danger },
});
