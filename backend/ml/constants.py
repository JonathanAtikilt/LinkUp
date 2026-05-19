"""Feature names, tactical categories, and archetype definitions."""

FEATURE_COLUMNS = [
    "goals_p90",
    "assists_p90",
    "xg_p90",
    "xa_p90",
    "shots_p90",
    "key_passes_p90",
    "progressive_passes_p90",
    "progressive_carries_p90",
    "tackles_p90",
    "interceptions_p90",
    "pressures_p90",
    "pass_completion",
    "dribbles_p90",
    "aerial_wins_p90",
    "crosses_p90",
    "through_balls_p90",
    "touches_in_box_p90",
    "recoveries_p90",
]

METADATA_COLUMNS = ["player_id", "name", "club", "position", "minutes", "imageUrl"]

# Subset exposed on GET /players for lightweight clients
LIST_KEY_TRAITS = [
    "goals_p90",
    "xg_p90",
    "key_passes_p90",
    "progressive_passes_p90",
    "tackles_p90",
    "pressures_p90",
]

# Tactical categories mapped from 18 per-90 features (weights sum to 1 per category)
TACTICAL_CATEGORIES = {
    "goal_threat": {
        "goals_p90": 0.35,
        "xg_p90": 0.35,
        "shots_p90": 0.20,
        "touches_in_box_p90": 0.10,
    },
    "creativity": {
        "assists_p90": 0.25,
        "xa_p90": 0.25,
        "key_passes_p90": 0.25,
        "through_balls_p90": 0.25,
    },
    "progression_passing": {
        "progressive_passes_p90": 0.50,
        "through_balls_p90": 0.30,
        "pass_completion": 0.20,
    },
    "progression_carrying": {
        "progressive_carries_p90": 0.60,
        "dribbles_p90": 0.40,
    },
    "defensive_volume": {
        "tackles_p90": 0.35,
        "interceptions_p90": 0.35,
        "recoveries_p90": 0.30,
    },
    "pressing": {
        "pressures_p90": 0.70,
        "tackles_p90": 0.30,
    },
    "possession_security": {
        "pass_completion": 0.50,
        "progressive_passes_p90": 0.25,
        "recoveries_p90": 0.25,
    },
    "aerial_presence": {
        "aerial_wins_p90": 1.0,
    },
    "box_presence": {
        "touches_in_box_p90": 0.50,
        "shots_p90": 0.30,
        "goals_p90": 0.20,
    },
    "width": {
        "crosses_p90": 0.60,
        "dribbles_p90": 0.40,
    },
    "centrality": {
        "key_passes_p90": 0.35,
        "progressive_passes_p90": 0.35,
        "touches_in_box_p90": 0.30,
    },
    "final_third_involvement": {
        "shots_p90": 0.25,
        "key_passes_p90": 0.25,
        "touches_in_box_p90": 0.25,
        "xg_p90": 0.25,
    },
}

# Human-readable archetype names derived from cluster centroids
ARCHETYPE_NAMES = [
    "Progressive Ball Carrier",
    "High-Volume Creator",
    "Defensive Ball-Winner",
    "Deep-Lying Distributor",
    "Pressing Forward",
    "Box-Crashing Midfielder",
    "Inverted Playmaker",
    "Touchline Winger",
    "Poacher",
    "Hybrid Fullback",
    "Ball-Playing Defender",
    "Sweeper Keeper",
]

DUO_TYPES = [
    "Creator + Finisher",
    "Ball-Winner + Distributor",
    "Wide Creator + Box Threat",
    "Pressing Pair",
    "Controller + Runner",
    "Balanced Complement",
    "Redundant Pair",
]

POSITIONS = ["GK", "DEF", "MID", "FWD"]
