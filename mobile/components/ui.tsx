import { ReactNode } from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, radius, spacing } from "@/constants/theme";

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export function ScoreMeter({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <View style={styles.meterTrack}>
      <View style={[styles.meterFill, { width: `${pct}%` }]} />
    </View>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function PitchBoard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.pitchBoard}>
      <View pointerEvents="none" style={styles.pitchHalfLine} />
      <View pointerEvents="none" style={styles.pitchCircle} />
      <View pointerEvents="none" style={[styles.pitchStripe, styles.pitchStripeA]} />
      <View pointerEvents="none" style={[styles.pitchStripe, styles.pitchStripeB]} />
      <View style={styles.pitchContent}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 2,
  },
  badge: {
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: "rgba(233, 0, 82, 0.16)",
    backgroundColor: colors.mintSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    color: colors.plum,
    fontSize: 11,
    fontWeight: "700",
  },
  meterTrack: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceStrong,
    overflow: "hidden",
  },
  meterFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
  },
  pitchBoard: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(0, 184, 107, 0.26)",
    backgroundColor: colors.pitchPanel,
    padding: spacing.lg,
    overflow: "hidden",
    shadowColor: colors.pitch700,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 2,
  },
  pitchContent: {
    position: "relative",
    zIndex: 1,
  },
  pitchHalfLine: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    top: "50%",
    height: 1,
    backgroundColor: colors.pitchLine,
  },
  pitchCircle: {
    position: "absolute",
    alignSelf: "center",
    top: "42%",
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    borderColor: colors.pitchLine,
  },
  pitchStripe: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "28%",
    backgroundColor: "rgba(255,255,255,0.34)",
  },
  pitchStripeA: {
    left: 0,
  },
  pitchStripeB: {
    right: 0,
  },
});
