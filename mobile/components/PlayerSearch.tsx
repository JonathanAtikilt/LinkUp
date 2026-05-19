import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "@/constants/theme";
import { PlayerSummary } from "@/lib/api";
import { PlayerAvatar } from "./PlayerAvatar";

export function PlayerSearch({
  players,
  onSelect,
  placeholder = "Search Premier League players…",
}: {
  players: PlayerSummary[];
  onSelect: (p: PlayerSummary) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return players.slice(0, 8);
    return players
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.club.toLowerCase().includes(q) ||
          p.archetype.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [players, query]);

  return (
    <View style={styles.wrap}>
      <View style={styles.inputShell}>
        <Ionicons name="search" size={18} color={colors.plumSoft} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedDark}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
      </View>
      {open && filtered.length > 0 ? (
        <View style={styles.dropdown}>
          {filtered.map((item) => (
            <Pressable
              key={item.player_id}
              style={styles.row}
              onPress={() => {
                onSelect(item);
                setQuery(item.name);
                setOpen(false);
              }}
            >
              <PlayerAvatar name={item.name} imageUrl={item.imageUrl} size={36} />
              <View style={styles.meta}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.sub}>
                  {item.club} · {item.position}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 10 },
  inputShell: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSolid,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    minHeight: 54,
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 1,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: spacing.md,
  },
  dropdown: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.cardSolid,
    maxHeight: 280,
    overflow: "hidden",
    shadowColor: colors.plum,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  meta: { flex: 1 },
  name: { color: colors.text, fontWeight: "700", fontSize: 15 },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
