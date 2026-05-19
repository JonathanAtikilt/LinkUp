import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/constants/theme";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.plum,
        headerTitleStyle: { fontWeight: "800", fontSize: 17, color: colors.plum },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.cardSolid,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingTop: 6,
          shadowColor: colors.plum,
          shadowOffset: { width: 0, height: -6 },
          shadowOpacity: 0.06,
          shadowRadius: 14,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="football-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="duo"
        options={{
          title: "Duo",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="front-three"
        options={{
          title: "Front 3",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="triangle-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="coach-fit"
        options={{
          title: "Coach",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="clipboard-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
