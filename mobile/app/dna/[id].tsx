import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { Badge, Card, SectionTitle } from "@/components/ui";
import { colors, spacing } from "@/constants/theme";
import { api, type PlayerDNA, type PlayerSummary } from "@/lib/api";

export default function PlayerDNAScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [dna, setDna] = useState<PlayerDNA | null>(null);
  const [similar, setSimilar] = useState<PlayerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.getPlayer(id), api.getSimilar(id)])
      .then(([d, s]) => {
        setDna(d);
        setSimilar(s);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (error || !dna) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || "Player not found"}</Text>
      </View>
    );
  }

  const topTraits = Object.entries(dna.radarTraits || {})
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 6);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <PlayerAvatar name={dna.name} imageUrl={dna.imageUrl} size={88} />
        <View style={styles.heroMeta}>
          <Text style={styles.name}>{dna.name}</Text>
          <Text style={styles.club}>
            {dna.club} · {dna.position}
          </Text>
          <Badge label={dna.archetype} />
          <Text style={styles.confidence}>
            Model confidence {dna.modelConfidence}%
          </Text>
        </View>
      </View>

      <Card>
        <SectionTitle title="Tactical radar" subtitle="Top normalized traits" />
        {topTraits.map(([k, v]) => (
          <View key={k} style={styles.traitRow}>
            <Text style={styles.traitKey}>{k.replace(/_/g, " ")}</Text>
            <View style={styles.traitBarTrack}>
              <View
                style={[
                  styles.traitBarFill,
                  {
                    width: `${Math.min(100, Math.abs(v) * 40 + 20)}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.traitVal}>{v.toFixed(2)}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <SectionTitle title="Strengths" />
        {dna.strengths.map((s) => (
          <Text key={s} style={styles.bullet}>
            + {s}
          </Text>
        ))}
      </Card>

      <Card>
        <SectionTitle title="Weaknesses" />
        {dna.weaknesses.map((w) => (
          <Text key={w} style={styles.bulletMuted}>
            − {w}
          </Text>
        ))}
      </Card>

      <Card>
        <SectionTitle title="Similar players" />
        <View style={styles.similarRow}>
          {similar.slice(0, 5).map((p) => (
            <View key={p.player_id} style={styles.similarItem}>
              <PlayerAvatar name={p.name} imageUrl={p.imageUrl} size={44} />
              <Text style={styles.similarName} numberOfLines={1}>
                {p.name.split(" ").pop()}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  hero: {
    flexDirection: "row",
    gap: spacing.lg,
    alignItems: "center",
    backgroundColor: colors.cardSolid,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  heroMeta: { flex: 1, gap: spacing.xs },
  name: { color: colors.text, fontSize: 24, fontWeight: "800" },
  club: { color: colors.muted, fontSize: 14 },
  confidence: { color: colors.mutedDark, fontSize: 12, marginTop: spacing.xs },
  traitRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  traitKey: { color: colors.muted, width: 110, fontSize: 11, textTransform: "capitalize" },
  traitBarTrack: { flex: 1, height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: "hidden" },
  traitBarFill: { height: "100%", backgroundColor: colors.pitch500 },
  traitVal: { color: colors.plum, width: 40, textAlign: "right", fontSize: 12, fontWeight: "700" },
  bullet: { color: colors.pitch700, marginBottom: 4, fontSize: 14 },
  bulletMuted: { color: colors.muted, marginBottom: 4, fontSize: 14 },
  similarRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  similarItem: { alignItems: "center", width: 56 },
  similarName: { color: colors.muted, fontSize: 10, marginTop: 4 },
  error: { color: colors.danger },
});
