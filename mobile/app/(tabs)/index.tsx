import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Badge, Card, PitchBoard, SectionTitle } from "@/components/ui";
import { colors, spacing, typography } from "@/constants/theme";
import { usePlayers } from "@/hooks/usePlayers";

const demos = [
  { label: "Saka + Odegaard", route: "/duo", params: { a: "Bukayo Saka", b: "Martin Ødegaard" } },
  { label: "Haaland partner", route: "/duo", params: { a: "Erling Haaland", b: "Phil Foden" } },
  { label: "Build a front 3", route: "/front-three" },
  { label: "Check coach fit", route: "/coach-fit" },
];

const featuredNames = [
  "Bukayo Saka",
  "Erling Haaland",
  "Mohamed Salah",
  "Cole Palmer",
  "Martin Ødegaard",
  "Phil Foden",
];

export default function DashboardScreen() {
  const { players, loading, error, findByName } = usePlayers();
  const clubCount = new Set(players.map((p) => p.club)).size;
  const featured = featuredNames.flatMap((n) => {
    const p = findByName(n);
    return p ? [p] : [];
  });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <PitchBoard>
        <Badge label="Premier League matchday lab" />
        <Text style={styles.hero}>Scout the whole league with friendly chemistry scores.</Text>
        <Text style={styles.lead}>
          Pick familiar players, compare partnerships, and see how an XI links up before kick-off.
        </Text>
        <View style={styles.statsRow}>
          <StatBox value={loading ? "…" : String(players.length)} label="players" />
          <StatBox value={loading ? "…" : String(clubCount)} label="clubs" />
          <StatBox value="18" label="traits" />
        </View>
        <View style={styles.pitchMini}>
          {featured.slice(0, 3).map((p) => (
            <Pressable key={p.player_id} onPress={() => router.push(`/dna/${p.player_id}`)}>
              <PlayerAvatar name={p.name} imageUrl={p.imageUrl} size={44} />
            </Pressable>
          ))}
        </View>
      </PitchBoard>

      <SectionTitle title="Find a player" subtitle="Jump straight to Player DNA" />
      {loading ? (
        <ActivityIndicator color={colors.accent} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <PlayerSearch
          players={players}
          onSelect={(p) => router.push(`/dna/${p.player_id}`)}
        />
      )}

      <SectionTitle title="Quick starters" subtitle="Try a ready-made Premier League scenario" />
      <View style={styles.demoGrid}>
        {demos.map((d) => (
          <Pressable
            key={d.label}
            style={styles.demoCard}
            onPress={() => {
              if (d.route === "/duo" && d.params) {
                router.push({
                  pathname: "/duo",
                  params: d.params as Record<string, string>,
                });
              } else {
                router.push(d.route as "/front-three" | "/coach-fit");
              }
            }}
          >
            <Text style={styles.demoLabel}>{d.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.featureRow}>
        {[
          { title: "Player DNA", desc: "Simple traits, strengths, and similar players.", path: "/dna/p_0000" },
          { title: "Duo Chemistry", desc: "See why two players fit together.", path: "/duo" },
          { title: "Front Three", desc: "Balance threat, width, and pressing.", path: "/front-three" },
        ].map((f) => (
          <Card key={f.title} style={styles.featureCard}>
            <Pressable onPress={() => router.push(f.path as never)}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureDesc}>{f.desc}</Text>
            </Pressable>
          </Card>
        ))}
      </View>
    </ScrollView>
  );
}

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: 44 },
  hero: { ...typography.hero, color: colors.text, marginTop: spacing.md },
  lead: { ...typography.body, color: colors.plumSoft, marginTop: spacing.md },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  statBox: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.white15,
    backgroundColor: "rgba(255,255,255,0.78)",
    padding: spacing.md,
  },
  statValue: { color: colors.plum, fontSize: 24, fontWeight: "800" },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: "600", marginTop: 2 },
  pitchMini: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.pitchLine,
  },
  error: { color: colors.danger },
  demoGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  demoCard: {
    width: "48%",
    minHeight: 72,
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSolid,
    padding: spacing.md,
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  demoLabel: { color: colors.plum, fontSize: 14, fontWeight: "800" },
  featureRow: { gap: spacing.md },
  featureCard: { marginBottom: 0 },
  featureTitle: { color: colors.accent, fontSize: 17, fontWeight: "800" },
  featureDesc: { color: colors.muted, fontSize: 13, marginTop: 4 },
});
