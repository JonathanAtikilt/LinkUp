/** LinkUp iPhone tokens: light, friendly, Premier League-inspired. */

export const colors = {
  bg: "#fbf8ff",
  bgDeep: "#efe7ff",
  card: "rgba(255, 255, 255, 0.94)",
  cardSolid: "#ffffff",
  surface: "#f4efff",
  surfaceStrong: "#ece4ff",
  border: "rgba(56, 0, 60, 0.12)",
  accent: "#e90052",
  accentDim: "#b10045",
  plum: "#38003c",
  plumSoft: "#6f2d76",
  cyan: "#04bfe8",
  cyanSoft: "#def8ff",
  mint: "#00d084",
  mintSoft: "#dcfff1",
  pitch400: "#1fd883",
  pitch500: "#00b86b",
  pitch600: "#009a62",
  pitch700: "#007a51",
  pitchPanel: "#e7fff3",
  pitchLine: "rgba(0, 122, 81, 0.18)",
  gold: "#ffbe0b",
  chalk: "#2b0630",
  text: "#26102d",
  muted: "#685a70",
  mutedDark: "#95899c",
  danger: "#d91e5b",
  white10: "rgba(255,255,255,0.72)",
  white15: "rgba(255,255,255,0.90)",
  black20: "rgba(56,0,60,0.07)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

const family = "Avenir Next";

export const typography = {
  hero: { fontFamily: family, fontSize: 31, fontWeight: "800" as const, letterSpacing: 0, lineHeight: 36 },
  h1: { fontFamily: family, fontSize: 28, fontWeight: "800" as const, letterSpacing: 0 },
  h2: { fontFamily: family, fontSize: 20, fontWeight: "700" as const, letterSpacing: 0 },
  h3: { fontFamily: family, fontSize: 17, fontWeight: "700" as const, letterSpacing: 0 },
  body: { fontFamily: family, fontSize: 15, fontWeight: "400" as const, lineHeight: 22, letterSpacing: 0 },
  caption: { fontFamily: family, fontSize: 12, fontWeight: "600" as const, letterSpacing: 0 },
  label: {
    fontFamily: family,
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 0,
    textTransform: "uppercase" as const,
  },
};
