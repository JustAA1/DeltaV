"""Export the compact data the site runs on.

    site/public/data/index.json          seasons list, scoring rules, champions
    site/public/data/season/{year}.json  raw race + sprint results for one season
    site/public/data/podiums.json        every podium since 1950

All standings (official, Formula 1.5, Reversed, What If) are computed in the browser from
the season files by site/src/engine/scoring.ts.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd

from config import (
    CHAMPIONSHIP_NOTES,
    CONSTRUCTORS_BEST_CAR_UNTIL,
    CONSTRUCTORS_RACE_POINTS,
    CONSTRUCTORS_START,
    CONSTRUCTOR_CHAMPIONSHIP_DSQ,
    CURRENT_SEASON,
    DRIVER_CHAMPIONSHIP_DSQ,
    DRIVERS_BEST_N_RESULTS,
    DRIVERS_SPLIT_BEST_N,
    FORMULA15_START,
    FORMULA15_TEAMS,
    LEADERBOARD_SEASONS,
    SITE_PUBLIC_DIR,
    display_event_name,
    get_team_color,
    normalize_team,
)
from history import DRIVERS_ONLY_EVENTS, HISTORY_END, load_history
from names import fold, short_event
from points_rules import race_points_schedule, race_points_system_label, sprint_points_schedule

logger = logging.getLogger(__name__)

DATA_DIR = Path(SITE_PUBLIC_DIR) / "data"


def _write(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")


def _num(value: Any) -> int | float:
    v = round(float(value), 2)
    return int(v) if v == int(v) else v


def is_dnf(status: str) -> bool:
    s = (status or "").strip().lower()
    if not s or s in ("finished", "lapped"):
        return False
    return not (s.startswith("+") and "lap" in s)


def _join(parts: list[str]) -> str:
    return "".join(parts) if len(parts) <= 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"


def formula15_notes(df: pd.DataFrame) -> list[str]:
    """Notes for midfield regulars who raced some weekends for a big-4 team."""
    big = set(FORMULA15_TEAMS)
    notes: list[str] = []
    for _, grp in df.groupby("driver_code", sort=True):
        on_big = grp[grp["team_norm"].isin(big)]
        off_big = grp[~grp["team_norm"].isin(big)]
        if on_big.empty or off_big["round"].nunique() <= on_big["round"].nunique():
            continue
        name = str(grp["driver_name"].iloc[-1])
        for team, rows in on_big.groupby("team_norm", sort=False):
            events = []
            for _, rnd_rows in rows.groupby("round", sort=True):
                ran = set(rnd_rows["session"])
                event = str(rnd_rows["event_name"].iloc[0])
                suffix = {"R": "", "S": " Sprint", "RS": " and Sprint"}["".join(sorted(ran))]
                events.append(f"the {event}{suffix}")
            notes.append(f"{name} raced for {team} at {_join(events)}.")
    return notes


def build_season(sessions: pd.DataFrame, year: int, links: dict[int, str]) -> dict[str, Any] | None:
    from assets import image_for_driver

    df = sessions[
        (sessions["year"] == year)
        & sessions["session"].isin(["R", "S"])
        & sessions["position"].notna()
    ].copy()
    if df.empty:
        return None
    if year == 1983:  # Brazil: nobody inherited Rosberg's second place, so Lauda was third (see podiums.py)
        df.loc[(df["round"] == 1) & (df["position"] >= 2), "position"] += 1
    df["team_norm"] = df["team"].fillna("").apply(normalize_team)
    # Within a sprint weekend the sprint comes first.
    df["_order"] = (df["session"] == "R").astype(int)
    df = df.sort_values(["round", "_order", "position"], kind="mergesort")

    codes = sorted(df["driver_code"].astype(str).unique())
    teams = sorted(t for t in df["team_norm"].unique())
    names = df.groupby("driver_code")["driver_name"].last().to_dict()
    d_idx = {c: i for i, c in enumerate(codes)}
    t_idx = {t: i for i, t in enumerate(teams)}

    rounds = []
    for rnd, grp in df.groupby("round", sort=True):
        name = display_event_name(year, int(rnd), str(grp["event_name"].iloc[0]))
        rounds.append(
            {
                "r": int(rnd),
                "name": name,
                "short": short_event(name),
                "country": str(grp["country"].iloc[0] or ""),
                "url": links.get(int(rnd)),
            }
        )

    out_sessions = []
    for (rnd, order), grp in df.groupby(["round", "_order"], sort=True):
        history = year <= HISTORY_END
        rows = [
            [
                d_idx[str(r.driver_code)],
                t_idx[r.team_norm],
                int(r.grid_position) if pd.notna(r.grid_position) else 0,
                int(r.position),
                _num(r.points if pd.notna(r.points) else 0),
                int(is_dnf(str(r.status or "")) or (history and r.unclassified)),
                *([_num(r.share), _num(r.bonus)] if history and (r.share != 1 or r.bonus) else []),
            ]
            for r in grp.itertuples()
        ]
        session = {"r": int(rnd), "s": "R" if order else "S", "x": rows}
        if grp["event_name"].iloc[0] in DRIVERS_ONLY_EVENTS:
            session["noTeams"] = True
        out_sessions.append(session)

    dsq_d = DRIVER_CHAMPIONSHIP_DSQ.get(year, ())
    dsq_t = CONSTRUCTOR_CHAMPIONSHIP_DSQ.get(year, ())
    return {
        "season": year,
        "rounds": rounds,
        "teams": [[t, get_team_color(t)] for t in teams],
        "drivers": [[c, names[c], image_for_driver(c, names[c])] for c in codes],
        "sessions": out_sessions,
        "notes": CHAMPIONSHIP_NOTES.get(year, []),
        "f15Notes": formula15_notes(df) if year >= FORMULA15_START else [],
        "dsqDrivers": [c for c in codes if any(x in fold(names[c]) for x in dsq_d)],
        "dsqTeams": [t for t in teams if any(x == fold(t) for x in dsq_t)],
    }


def scoring_rules(year: int) -> dict[str, Any]:
    rules: dict[str, Any] = {
        "race": race_points_schedule(year),
        "sprint": sprint_points_schedule(year),
        "label": race_points_system_label(year),
    }
    if 2019 <= year <= 2024:
        rules["fastestLap"] = "top10"
    elif year <= 1959:
        rules["fastestLap"] = "any"
    if year in DRIVERS_SPLIT_BEST_N:
        rules["split"] = list(DRIVERS_SPLIT_BEST_N[year])
    elif year in DRIVERS_BEST_N_RESULTS:
        rules["bestN"] = DRIVERS_BEST_N_RESULTS[year]
    if year < CONSTRUCTORS_START:
        rules["noTeams"] = True
    elif year <= CONSTRUCTORS_BEST_CAR_UNTIL:
        rules["bestCar"] = {k: rules[k] for k in ("split", "bestN") if k in rules}
        if year in CONSTRUCTORS_RACE_POINTS:
            rules["bestCar"]["race"] = CONSTRUCTORS_RACE_POINTS[year]
    return rules


def export_seasons(sessions: pd.DataFrame) -> None:
    from f1_results_links import official_links

    season_dir = DATA_DIR / "season"
    index: dict[str, Any] = {
        "current": CURRENT_SEASON,
        "f15": {"start": FORMULA15_START, "teams": FORMULA15_TEAMS},
        "seasons": {},
    }
    for year in LEADERBOARD_SEASONS:
        df = sessions[(sessions["year"] == year) & (sessions["session"] == "R")]
        names = {
            int(r): display_event_name(year, int(r), str(g["event_name"].iloc[0]))
            for r, g in df.groupby("round")
        }
        payload = build_season(sessions, year, official_links(year, names))
        if payload is None:
            logger.warning("No results for %d", year)
            continue
        _write(season_dir / f"{year}.json", payload)
        index["seasons"][str(year)] = scoring_rules(year)
    _write(DATA_DIR / "index.json", index)
    logger.info("Wrote %d season files → %s", len(index["seasons"]), season_dir)


def export_site(sessions: pd.DataFrame | None = None) -> None:
    from podiums import build_podiums

    if sessions is None:
        from ingest import load_sessions

        sessions = load_sessions()
    export_seasons(pd.concat([load_history(), sessions[sessions["year"] > HISTORY_END]], ignore_index=True))
    payload = build_podiums(sessions)
    _write(DATA_DIR / "podiums.json", payload)
    logger.info("Wrote %d podiums → %s", len(payload["races"]), DATA_DIR)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    export_site()
