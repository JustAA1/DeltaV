"""Every Formula 1 podium since 1950, for Podigami.

1950-1979 comes from a committed snapshot (`static/podiums_1950_1979.json`); it never changes.
Rebuild it with `python podiums.py --refresh-history`. 1980 onward comes from ingested results.
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any

import pandas as pd

from config import CURRENT_SEASON, display_event_name, get_team_color, normalize_team
from names import fold, short_event

logger = logging.getLogger(__name__)

HISTORY_PATH = Path(__file__).resolve().parent / "static" / "podiums_1950_1979.json"
HISTORY_END = 1979

# One person, two spellings across data sources.
NAME_ALIASES = {
    "andrea kimi antonelli": "Kimi Antonelli",
    "sergio perez": "Sergio Pérez",
    "nico hulkenberg": "Nico Hülkenberg",
    "juan fangio": "Juan Manuel Fangio",
}

# (year, round) -> (correct podium as {source position: official position}, note).
# 1983 Brazil: FISA disqualified Rosberg from 2nd but promoted nobody.
CORRECTIONS: dict[tuple[int, int], tuple[dict[int, int], str]] = {
    (1983, 1): (
        {1: 1, 2: 3},
        "Keke Rosberg finished second but was disqualified for a push start in the pits. "
        "Nobody was promoted, so second place was never awarded.",
    ),
}


def fetch_history() -> list[dict[str, Any]]:
    from jolpica import _get

    races: dict[tuple[int, int], dict[str, Any]] = {}
    for position in (1, 2, 3):
        offset = 0
        while True:
            data = _get(f"results/{position}.json", {"limit": 100, "offset": offset})
            page = data["MRData"]["RaceTable"]["Races"]
            for race in page:
                year, rnd = int(race["season"]), int(race["round"])
                if year > HISTORY_END:
                    continue
                entry = races.setdefault(
                    (year, rnd),
                    {
                        "year": year,
                        "round": rnd,
                        "event": race["raceName"],
                        "country": race["Circuit"]["Location"]["country"],
                        "podium": [],
                    },
                )
                for res in race["Results"]:
                    d = res["Driver"]
                    entry["podium"].append(
                        [position, f"{d['givenName']} {d['familyName']}", res["Constructor"]["name"]]
                    )
            offset += 100
            if not page or int(page[-1]["season"]) > HISTORY_END:
                break
            time.sleep(1)
    return [races[k] for k in sorted(races)]


def _surname_code(name: str) -> str:
    parts = [p for p in fold(name).split() if p not in ("jr", "jr.")]
    return "".join(c for c in parts[-1] if c.isalpha())[:3].upper()


def build_podiums(sessions: pd.DataFrame) -> dict[str, Any]:
    """Compact payload: shared driver/team tables plus one row per race.

    races: [year, round, event, short, country, url, [[place, driverIdx, teamIdx], ...], note]
    """
    from assets import image_for_driver
    from f1_results_links import official_links

    races = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
    df = sessions[
        (sessions["session"] == "R")
        & sessions["position"].isin([1, 2, 3])
        & (sessions["year"] > HISTORY_END)
    ]
    official_codes: dict[str, str] = {}
    for (year, rnd), grp in df.groupby(["year", "round"], sort=True):
        first = grp.iloc[0]
        for r in grp.itertuples():
            if len(str(r.driver_code)) == 3:
                official_codes[fold(r.driver_name)] = str(r.driver_code)
        races.append(
            {
                "year": int(year),
                "round": int(rnd),
                "event": display_event_name(int(year), int(rnd), str(first["event_name"])),
                "country": str(first["country"] or ""),
                "podium": [
                    [int(r.position), str(r.driver_name), str(r.team)]
                    for r in grp.sort_values("position").itertuples()
                ],
            }
        )

    names_by_year: dict[int, dict[int, str]] = {}
    for race in races:
        names_by_year.setdefault(race["year"], {})[race["round"]] = race["event"]
    links = {year: official_links(year, names) for year, names in names_by_year.items()}

    drivers: dict[str, int] = {}
    driver_rows: list[list[Any]] = []
    teams: dict[str, int] = {}
    team_rows: list[list[str]] = []

    def driver_index(name: str) -> int:
        name = NAME_ALIASES.get(fold(name), name)
        key = fold(name)
        if key not in drivers:
            drivers[key] = len(driver_rows)
            code = official_codes.get(key) or _surname_code(name)
            driver_rows.append([key.replace(" ", "-"), code, name, image_for_driver(code, name)])
        return drivers[key]

    def team_index(team: str) -> int:
        team = normalize_team(team)
        if team not in teams:
            teams[team] = len(team_rows)
            team_rows.append([team, get_team_color(team)])
        return teams[team]

    out = []
    for race in races:
        key = (race["year"], race["round"])
        remap, note = CORRECTIONS.get(key, (None, None))
        podium = [
            [remap[p] if remap else p, driver_index(name), team_index(team)]
            for p, name, team in race["podium"]
            if remap is None or p in remap
        ]
        out.append(
            [
                *key,
                race["event"],
                short_event(race["event"]),
                race["country"],
                links[race["year"]].get(race["round"]),
                podium,
                note,
            ]
        )

    current = sessions[
        (sessions["year"] == CURRENT_SEASON) & (sessions["session"] == "R")
    ]["driver_name"].map(lambda n: fold(NAME_ALIASES.get(fold(n), n)))
    active = sorted({drivers[n] for n in current if n in drivers})
    return {"drivers": driver_rows, "teams": team_rows, "races": out, "active": active}


if __name__ == "__main__":
    import sys

    logging.basicConfig(level=logging.INFO)
    if "--refresh-history" in sys.argv:
        rows = fetch_history()
        HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
        lines = ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
        HISTORY_PATH.write_text(f"[\n{lines}\n]\n", encoding="utf-8")
        logger.info("Wrote %d races → %s", len(rows), HISTORY_PATH)
