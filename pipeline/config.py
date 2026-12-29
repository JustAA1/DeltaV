"""Central configuration for the DeltaV data pipeline."""

from __future__ import annotations

from pathlib import Path

INGEST_SEASONS: list[int] = list(range(2020, 2027))  # race data from FastF1
LEADERBOARD_SEASONS: list[int] = list(range(1950, 2027))
CURRENT_SEASON: int = 2026
DEFAULT_TEAM_COLOR: str = "#888888"

# Midfield-only championship (big 4 removed + races rescored).
FORMULA15_START: int = 2021
FORMULA15_TEAMS: list[str] = [
    "Mercedes",
    "Red Bull Racing",
    "Ferrari",
    "McLaren",
]

# Drivers' championship dropped-scores: best N results over the whole season...
DRIVERS_BEST_N_RESULTS: dict[int, int] = {
    **{year: 4 for year in range(1950, 1954)},
    **{year: 5 for year in (1954, 1955, 1956, 1957, 1959, 1961, 1962, 1966)},
    **{year: 6 for year in (1958, 1960, 1963, 1964, 1965)},
    **{year: 11 for year in range(1981, 1991)},
}
# ...or from each part of it.
# year -> (first_half_race_count, best_from_first, best_from_second)
DRIVERS_SPLIT_BEST_N: dict[int, tuple[int, int, int]] = {
    1967: (6, 5, 4),
    1968: (6, 5, 5),
    1969: (6, 5, 4),
    1970: (7, 6, 5),
    1971: (6, 5, 4),
    1972: (6, 5, 5),
    1973: (8, 7, 6),
    1974: (8, 7, 6),
    1975: (7, 6, 6),
    1976: (8, 7, 7),
    1977: (9, 8, 7),
    1978: (8, 7, 7),
    1979: (7, 4, 4),
    1980: (7, 5, 5),  # best 5 of first 7 + best 5 of last 7
}

# The Constructors' Championship began in 1958. Until 1978 only a team's best car scored,
# under the same dropped-score rule as the drivers.
CONSTRUCTORS_START: int = 1958
CONSTRUCTORS_BEST_CAR_UNTIL: int = 1978
CONSTRUCTORS_RACE_POINTS: dict[int, list[int]] = {1961: [8, 6, 4, 3, 2, 1]}

# Season notes shown under the championship chart (half points, DSQs, etc.).
CHAMPIONSHIP_NOTES: dict[int, list[str]] = {
    1975: [
        "Spain and Austria: half points awarded after both races were stopped early.",
    ],
    1983: [
        "Brazil: Keke Rosberg was disqualified from second place and nobody was promoted, so it was never awarded.",
    ],
    1984: [
        "Monaco: half points awarded after the race was stopped early due to rain.",
    ],
    1991: [
        "Australia: half points awarded after the race was stopped early due to rain.",
    ],
    1997: [
        "Michael Schumacher was disqualified from the Drivers' Championship after the Jerez collision with Jacques Villeneuve.",
    ],
    2007: [
        "McLaren was disqualified from the Constructors' Championship (Spygate).",
    ],
    2009: [
        "Malaysia: half points awarded after the race was stopped early due to rain.",
    ],
    2014: [
        "Abu Dhabi: double points awarded for the season finale.",
    ],
    2021: [
        "Belgium (Spa): half points awarded after the race was stopped early due to rain.",
    ],
}

# Championship exclusions (still plotted; marked DQ in the standings).
# Drivers matched on normalized full name; constructors on normalized team name.
DRIVER_CHAMPIONSHIP_DSQ: dict[int, tuple[str, ...]] = {
    1997: ("michael schumacher",),
}
CONSTRUCTOR_CHAMPIONSHIP_DSQ: dict[int, tuple[str, ...]] = {
    2007: ("mclaren",),
}

# Canonical F1 team colors (current + era-correct historical liveries)
TEAM_COLORS: dict[str, str] = {
    # Current / recent grid
    "McLaren": "#FF8000",
    "Mercedes": "#27F4D2",
    "Red Bull Racing": "#3671C6",
    "Ferrari": "#E8002D",
    "Williams": "#64C4FF",
    "Racing Bulls": "#6692FF",
    "Audi": "#F50537",
    "Alpine": "#FF87BC",
    "Haas F1 Team": "#B6BABD",
    "Cadillac": "#A7ADB2",
    "Kick Sauber": "#52E252",
    "Aston Martin": "#229971",
    # Historical / alternate names (keep era identity for leaderboard colors)
    "Red Bull": "#3671C6",
    "Oracle Red Bull Racing": "#3671C6",
    "AlphaTauri": "#2B4562",
    "RB": "#6692FF",
    "Visa Cash App RB": "#6692FF",
    "Sauber": "#9B0000",
    "Stake F1 Team Kick Sauber": "#52E252",
    "Alfa Romeo": "#900000",
    "Alfa Romeo Racing": "#900000",
    "Alpha Romeo": "#900000",
    "Haas": "#B6BABD",
    "Haas F1": "#B6BABD",
    "Toro Rosso": "#469BFF",
    "Renault": "#FFF500",
    "Racing Point": "#F596C8",
    "Force India": "#F596C8",
    "Williams Racing": "#64C4FF",
    "McLaren Formula 1 Team": "#FF8000",
    "Mercedes-AMG PETRONAS F1 Team": "#27F4D2",
    "Scuderia Ferrari": "#E8002D",
    "Alpine F1 Team": "#FF87BC",
    "Aston Martin Aramco": "#229971",
    "Aston Martin Cognizant": "#006F62",
    # Pre-2020 grid
    "Lotus F1": "#FFB800",
    "Lotus": "#FFB800",
    "Manor Marussia F1 Team": "#B1001F",
    "Manor Marussia": "#B1001F",
    "Manor": "#B1001F",
    "Marussia": "#6E0000",
    "Caterham": "#005A2F",
    "Sauber F1 Team": "#9B0000",
    # 2005–2013 era
    "BMW Sauber": "#FFFFFF",
    "Toyota": "#EB0A1E",
    "Honda": "#FFFFFF",
    "Brawn": "#C8FF00",
    "Brawn GP": "#C8FF00",
    "Super Aguri": "#FFFFFF",
    "Midland": "#E10600",
    "MF1 Racing": "#E10600",
    "Spyker": "#F36C21",
    "Spyker MF1": "#F36C21",
    "Jordan": "#FFD700",
    "Jordan Grand Prix": "#FFD700",
    "Minardi": "#000000",
    "BAR": "#FFFFFF",
    "BAR Honda": "#FFFFFF",
    "British American Racing": "#FFFFFF",
    "HRT": "#A29167",
    "HRT F1 Team": "#A29167",
    "Hispania Racing": "#A29167",
    "Virgin": "#F40000",
    "Virgin Racing": "#F40000",
    "Marussia Virgin Racing": "#F40000",
    "Lotus Racing": "#FFB800",
    "Team Lotus": "#FFB800",
    # 1990–2004 era
    "Benetton": "#00B140",
    "Benetton Formula": "#00B140",
    "Tyrrell": "#0033A0",
    "Ligier": "#0072BB",
    "Prost": "#0072BB",
    "Prost Grand Prix": "#0072BB",
    "Footwork": "#FFFFFF",
    "Arrows": "#FF6600",
    "Stewart": "#FFFFFF",
    "Stewart Grand Prix": "#FFFFFF",
    "Jaguar": "#006F62",
    "Jaguar Racing": "#006F62",
    "Pacific": "#FF6600",
    "Pacific Racing": "#FF6600",
    "Forti": "#FFD700",
    "Simtek": "#6E0000",
    "Larrousse": "#FFD700",
    "Dallara": "#FF0000",
    "Lola": "#E10600",
    "MasterCard Lola": "#E10600",
    "March": "#009639",
    "Leyton House": "#00A3E0",
    "Brabham": "#0055A5",
    "Fondmetal": "#FFD700",
    "Andrea Moda": "#000000",
    "Coloni": "#FFD700",
    "AGS": "#FFFFFF",
    "Onyx": "#FFFFFF",
    "Euro Brun": "#FF6600",
    "Osella": "#FFFFFF",
    "Life": "#FFD700",
    "Zakspeed": "#E10600",
    "Rial": "#FFD700",
    # 1950s-1970s podium finishers: works liveries, else national racing colors
    "Maserati": "#B5122B",
    "Lancia": "#A3132A",
    "Cooper": "#1F7A4D",
    "Cooper-Climax": "#1F7A4D",
    "Cooper-Maserati": "#1F7A4D",
    "Cooper-BRM": "#1F7A4D",
    "Vanwall": "#0F6B43",
    "Connaught": "#2E8B57",
    "BRM": "#4F7F63",
    "Surtees": "#4C78C9",
    "Hesketh": "#F4F4F4",
    "Penske": "#E03A3E",
    "Wolf": "#C9A227",
    "Matra": "#2D7DD2",
    "Matra-Ford": "#2D7DD2",
    "Gordini": "#5AA9E6",
    "Talbot-Lago": "#7FB7E8",
    "Porsche": "#C9CDD2",
    "Eagle-Weslake": "#3B5BA5",
    "Kurtis Kraft": "#E8D9B5",
    "Kuzma": "#D9B86C",
    "Epperly": "#CFAE70",
    "Lesovsky": "#BFA06A",
    "Deidt": "#6F9BD1",
    "Phillips": "#C98B6B",
    "HWM": "#2E8B57",
    "ERA": "#2E8B57",
    "Alta": "#2E8B57",
    "Frazer Nash": "#2E8B57",
    "Cooper-Alfa Romeo": "#1F7A4D",
    "Cooper-Ferrari": "#1F7A4D",
    "BRP": "#8FC1A9",
    "Brabham-Alfa Romeo": "#C8102E",
    "March-Alfa Romeo": "#009639",
    "Simca": "#5AA9E6",
    "Veritas": "#C9CDD2",
    "AFM": "#C9CDD2",
    "OSCA": "#B5122B",
    "De Tomaso": "#B5122B",
    "De Tomaso-Alfa Romeo": "#B5122B",
    "De Tomaso-Osca": "#B5122B",
    "LDS-Alfa Romeo": "#2E8B57",
    "Eagle-Climax": "#3B5BA5",
    "Embassy Hill": "#F4F4F4",
    "Iso Marlboro": "#E03A3E",
    "Parnelli": "#D9D9D9",
    "Shadow-Matra": "#000000",
    "Marchese": "#888888",
    "Schroeder": "#A9907A",
    "Kojima": "#3A3A3A",
    "Merzario": "#B5122B",
    # 1980s extras
    "Toleman": "#FFD700",
    "Spirit": "#FFFFFF",
    "RAM": "#FF6600",
    "Theodore": "#FFFFFF",
    "Ensign": "#FF6600",
    "Fittipaldi": "#FFD700",
    "Shadow": "#000000",
    "ATS": "#FFD700",
}

# Branding / spelling variants only — do NOT collapse distinct historical teams
# (e.g. Alfa Romeo ≠ Kick Sauber) so leaderboard colors stay era-correct.
TEAM_ALIASES: dict[str, str] = {
    "Red Bull": "Red Bull Racing",
    "Oracle Red Bull Racing": "Red Bull Racing",
    "RB": "Racing Bulls",
    "RB F1 Team": "Racing Bulls",
    "Visa Cash App RB": "Racing Bulls",
    "Cadillac F1 Team": "Cadillac",
    "Stake F1 Team Kick Sauber": "Kick Sauber",
    "Haas": "Haas F1 Team",
    "Haas F1": "Haas F1 Team",
    "Williams Racing": "Williams",
    "McLaren Formula 1 Team": "McLaren",
    "Mercedes-AMG PETRONAS F1 Team": "Mercedes",
    "Scuderia Ferrari": "Ferrari",
    "Alpine F1 Team": "Alpine",
    "Aston Martin Aramco": "Aston Martin",
    "Aston Martin Cognizant": "Aston Martin",
    "Alfa Romeo Racing": "Alfa Romeo",
    "Alpha Romeo": "Alfa Romeo",
    "Lotus": "Team Lotus",
    "Manor Marussia F1 Team": "Manor",
    "Manor Marussia": "Manor",
    "Sauber F1 Team": "Sauber",
    "Brawn GP": "Brawn",
    "BAR Honda": "BAR",
    "British American Racing": "BAR",
    "Jordan Grand Prix": "Jordan",
    "MF1 Racing": "Midland",
    "Spyker MF1": "Spyker",
    "HRT F1 Team": "HRT",
    "Hispania Racing": "HRT",
    "Virgin Racing": "Virgin",
    "Marussia Virgin Racing": "Virgin",
    "Benetton Formula": "Benetton",
    "Prost Grand Prix": "Prost",
    "Stewart Grand Prix": "Stewart",
    "Jaguar Racing": "Jaguar",
    "Pacific Racing": "Pacific",
    "MasterCard Lola": "Lola",
    "Leyton House": "March",
}

# 2026 calendar (round -> event name). Saudi was cancelled; Bahrain was moved to
# Kuala Lumpur as round 16 (23 races).
RACES_2026: dict[int, str] = {
    1: "Australian Grand Prix",
    2: "Chinese Grand Prix",
    3: "Japanese Grand Prix",
    4: "Miami Grand Prix",
    5: "Canadian Grand Prix",
    6: "Monaco Grand Prix",
    7: "Barcelona Grand Prix",
    8: "Austrian Grand Prix",
    9: "British Grand Prix",
    10: "Belgian Grand Prix",
    11: "Hungarian Grand Prix",
    12: "Dutch Grand Prix",
    13: "Italian Grand Prix",
    14: "Madrid Grand Prix",
    15: "Azerbaijan Grand Prix",
    16: "Bahrain Grand Prix",
    17: "Singapore Grand Prix",
    18: "United States Grand Prix",
    19: "Mexico City Grand Prix",
    20: "São Paulo Grand Prix",
    21: "Las Vegas Grand Prix",
    22: "Qatar Grand Prix",
    23: "Abu Dhabi Grand Prix",
}

POINTS_SYSTEM = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
SPRINT_POINTS_SYSTEM = [8, 7, 6, 5, 4, 3, 2, 1]

_PIPELINE_ROOT = Path(__file__).resolve().parent
DATA_DIR = str(_PIPELINE_ROOT / "data")
CACHE_DIR = str(_PIPELINE_ROOT / "data" / "cache")
OUTPUTS_DIR = str(_PIPELINE_ROOT / "outputs")
PARQUET_PATH = str(_PIPELINE_ROOT / "data" / "sessions.parquet")
SITE_PUBLIC_DIR = str(_PIPELINE_ROOT.parent / "site" / "public")


def display_event_name(year: int, rnd: int, fallback: str = "") -> str:
    """Prefer the canonical 2026 calendar name when FastF1 still uses an old title."""
    if year == CURRENT_SEASON and rnd in RACES_2026:
        return RACES_2026[rnd]
    return fallback or f"Round {rnd}"


def normalize_team(team: str) -> str:
    """Return canonical team name."""
    if not team:
        return "Unknown"
    return TEAM_ALIASES.get(team, team)


def get_team_color(name: str | None) -> str:
    """Look up team color with alias normalization and fallback."""
    if not name:
        return DEFAULT_TEAM_COLOR
    # Prefer the exact historical name (e.g. Cognizant green) before aliasing.
    if name in TEAM_COLORS:
        return TEAM_COLORS[name]
    canonical = normalize_team(name)
    if canonical in TEAM_COLORS:
        return TEAM_COLORS[canonical]
    team_lower = canonical.lower()
    for team, color in TEAM_COLORS.items():
        if team.lower() in team_lower or team_lower in team.lower():
            return color
    return DEFAULT_TEAM_COLOR
