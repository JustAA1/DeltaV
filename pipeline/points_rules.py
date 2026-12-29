"""Points tables for each season."""

from __future__ import annotations

from config import POINTS_SYSTEM, SPRINT_POINTS_SYSTEM


def race_points_schedule(year: int) -> list[float]:
    if year >= 2010:
        return list(POINTS_SYSTEM)
    if year >= 2003:
        return [10, 8, 6, 5, 4, 3, 2, 1]
    if year >= 1991:
        return [10, 6, 4, 3, 2, 1]
    if year >= 1961:
        return [9, 6, 4, 3, 2, 1]
    if year == 1960:
        return [8, 6, 4, 3, 2, 1]
    return [8, 6, 4, 3, 2]


def sprint_points_schedule(year: int) -> list[float]:
    if year >= 2022:
        return list(SPRINT_POINTS_SYSTEM)
    if year == 2021:
        return [3, 2, 1]
    return []


def race_points_system_label(year: int) -> str:
    if year >= 2010:
        return "25-point system"
    if year >= 2003:
        return "Top 8 scored"
    if year >= 1991:
        return "Top 6 scored"
    return "-".join(str(p) for p in race_points_schedule(year))
