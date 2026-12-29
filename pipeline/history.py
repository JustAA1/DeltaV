"""Race results for 1950-1979, from a committed snapshot of Jolpica (these never change).

`python history.py --refresh` downloads `static/results_1950_1979.json` again (about 80 requests).

These seasons have quirks later ones don't, so rows carry two extra columns:

    share   the driver's part of the car's points. 0: couldn't score and the car behind inherited
            the points (Formula 2 cars, retirements). -1: couldn't score and nobody inherited.
    bonus   fastest-lap points included in `points` (1950-1959, split when several drivers tied).
"""

from __future__ import annotations

import html
import json
import logging
import time
from itertools import groupby
from pathlib import Path
from typing import Any

import pandas as pd

from points_rules import race_points_schedule

logger = logging.getLogger(__name__)

HISTORY_START, HISTORY_END = 1950, 1979
RESULTS_PATH = Path(__file__).resolve().parent / "static" / "results_1950_1979.json"

# (year, round, driverId, position): points the source lists but the championship didn't count.
# Fangio also finished second at Monaco in 1956; his official total of 30 leaves this half-share out.
UNCOUNTED = {(1956, 2, "fangio", 4)}

# Championship rounds that didn't count for constructors.
DRIVERS_ONLY_EVENTS = {"Indianapolis 500"}


def fetch_results() -> list[dict[str, Any]]:
    """One entry per race. results: [driverId, name, team, grid, position, classification, points, status]"""
    from jolpica import _get

    races: dict[tuple[int, int], dict[str, Any]] = {}
    offset = 0
    while True:
        page = _get("results.json", {"limit": 100, "offset": offset}, retries=12)["MRData"]["RaceTable"]["Races"]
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
                    "results": [],
                },
            )
            for r in race["Results"]:
                d = r["Driver"]
                entry["results"].append(
                    [
                        d["driverId"],
                        f"{d['givenName']} {d['familyName']}",
                        html.unescape(r["Constructor"]["name"]),
                        int(r["grid"] or 0),
                        int(r["position"]),
                        r["positionText"],
                        float(r["points"]),
                        r["status"],
                    ]
                )
        if not page or int(page[-1]["season"]) > HISTORY_END:
            break
        offset += 100
        time.sleep(1.5)
    return [races[k] for k in sorted(races)]


def _score_columns(year: int, rows: list[list[Any]]) -> list[tuple[float, float]]:
    """(share, bonus) for each row of a race, in the order given."""
    schedule = race_points_schedule(year)
    paid = lambda place: schedule[place - 1] if place <= len(schedule) else 0  # noqa: E731
    cars = [list(g) for _, g in groupby(rows, key=lambda r: r[4])]
    out: list[tuple[float, float]] = []
    skipped = 0
    for i, car in enumerate(cars):
        place = car[0][4]
        points = [r[6] for r in car]
        if not car[0][5].isdigit():  # retired, not classified or disqualified
            out += [(0, p) for p in points]
            continue
        due = paid(place - skipped)
        if due and not sum(points):
            later = next((c for c in cars[i + 1 :] if c[0][5].isdigit() and sum(r[6] for r in c)), None)
            kept_place = later and int(sum(r[6] for r in later)) == paid(later[0][4] - skipped)
            if kept_place:
                out += [(-1, 0)] * len(car)
            else:
                skipped += 1
                out += [(0, 0)] * len(car)
            continue
        if not due:
            out += [(1, p) for p in points]
            continue
        extra = round(sum(points) - due, 2)
        half = len(car) == 1 and extra < 0  # half-points race
        scorers = sum(p > 0 for p in points)
        even = due / scorers
        for p in points:
            bonus = 0 if half or not p else round(p - even, 2)
            out.append((1 if p else 0, bonus if bonus > 0.01 else 0))
    return out


def load_history() -> pd.DataFrame:
    """Same columns as the ingested results, plus `share`, `bonus` and `unclassified`."""
    from podiums import NAME_ALIASES
    from names import fold

    out: list[dict[str, Any]] = []
    for race in json.loads(RESULTS_PATH.read_text(encoding="utf-8")):
        # Entered but never started.
        rows = sorted((r for r in race["results"] if r[5] not in ("W", "F")), key=lambda r: r[4])
        for r, (share, bonus) in zip(rows, _score_columns(race["year"], rows), strict=True):
            if (race["year"], race["round"], r[0], r[4]) in UNCOUNTED:
                r[6], share = 0.0, -1
            out.append(
                {
                    "year": race["year"],
                    "round": race["round"],
                    "session": "R",
                    "event_name": race["event"],
                    "country": race["country"],
                    "driver_code": r[0].upper(),
                    "driver_name": NAME_ALIASES.get(fold(r[1]), r[1]),
                    "team": r[2],
                    "grid_position": r[3],
                    "position": r[4],
                    "status": r[7],
                    "points": r[6],
                    "share": share,
                    "bonus": bonus,
                    "unclassified": not r[5].isdigit(),
                }
            )
    return pd.DataFrame(out)


if __name__ == "__main__":
    import sys

    logging.basicConfig(level=logging.INFO)
    if "--refresh" in sys.argv:
        races = fetch_results()
        lines = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in races)
        RESULTS_PATH.write_text(f"[\n{lines}\n]\n", encoding="utf-8")
        logger.info("Wrote %d races → %s", len(races), RESULTS_PATH)
