"""Name helpers shared by the exporters."""

from __future__ import annotations

import unicodedata

# Map event names to a short country/location label for chart axes.
EVENT_SHORT: dict[str, str] = {
    "Australian": "Australia",
    "Chinese": "China",
    "Japanese": "Japan",
    "Bahrain": "Bahrain",
    "Saudi Arabian": "Saudi Arabia",
    "Miami": "Miami",
    "Emilia Romagna": "Imola",
    "Monaco": "Monaco",
    "Canadian": "Canada",
    "Spanish": "Spain",
    "Barcelona": "Barcelona",
    "Madrid": "Madrid",
    "Austrian": "Austria",
    "British": "Britain",
    "Hungarian": "Hungary",
    "Belgian": "Belgium",
    "Dutch": "Netherlands",
    "Italian": "Italy",
    "Azerbaijan": "Azerbaijan",
    "Singapore": "Singapore",
    "United States": "USA",
    "United States West": "US West",
    "Mexico City": "Mexico",
    "Mexican": "Mexico",
    "São Paulo": "Brazil",
    "Sao Paulo": "Brazil",
    "Brazilian": "Brazil",
    "Las Vegas": "Las Vegas",
    "Qatar": "Qatar",
    "Abu Dhabi": "Abu Dhabi",
    # 2020–2021 calendar extras / one-offs
    "Styrian": "Styria",
    "70th Anniversary": "70th Anniv.",
    "Tuscan": "Tuscany",
    "Eifel": "Eifel",
    "Portuguese": "Portugal",
    "Sakhir": "Sakhir",
    "Turkish": "Turkey",
    "Russian": "Russia",
    "French": "France",
    "German": "Germany",
    "Malaysian": "Malaysia",
    "European": "Europe",
    "Korean": "Korea",
    "Indian": "India",
    "San Marino": "San Marino",
    "Pacific": "Pacific",
    "Argentine": "Argentina",
    "Moroccan": "Morocco",
    "Swedish": "Sweden",
    "Swiss": "Switzerland",
    "South African": "South Africa",
    "Luxembourg": "Luxembourg",
}


def short_event(name: str) -> str:
    """Compact country/location label for chart axes (drop 'Grand Prix')."""
    if not name:
        return ""
    base = " ".join(name.replace("Grand Prix", "").split()).strip()
    return EVENT_SHORT.get(base, base)


def fold(value: str) -> str:
    """Lowercase, accent-free, single-spaced."""
    text = unicodedata.normalize("NFKD", value or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(text.lower().split())
