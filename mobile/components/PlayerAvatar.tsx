import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function PlayerAvatar({
  name,
  imageUrl,
  size = 48,
}: {
  name: string;
  imageUrl?: string;
  size?: number;
}) {
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={[styles.avatar, style]}
        accessibilityLabel={name}
      />
    );
  }
  return (
    <View style={[styles.avatar, styles.fallback, style]}>
      <Text style={[styles.initials, { fontSize: size * 0.32 }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderWidth: 2,
    borderColor: colors.cardSolid,
    backgroundColor: colors.mintSoft,
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  initials: {
    color: colors.cardSolid,
    fontWeight: "700",
  },
});
