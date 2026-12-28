"""Official formula1.com race-result URLs, keyed by season round."""

from __future__ import annotations

import json
import logging
import re
import time
import unicodedata
from pathlib import Path
from typing import Any

import requests

from config import CURRENT_SEASON

logger = logging.getLogger(__name__)

# Committed: race ids never change once a season is over.
CACHE_PATH = Path(__file__).resolve().parent / "static" / "f1_race_ids.json"

UA = {"User-Agent": "DeltaV/1.0 (https://github.com; race-result links)"}
RESULTS_INDEX = "https://www.formula1.com/en/results/{year}/races"
RESULT_URL = "https://www.formula1.com/en/results/{year}/races/{race_id}/{slug}/race-result"
HREF_RE = re.compile(r"/en/results/(\d{4})/races/(\d+)/([a-z0-9\-]+)/race-result")

# F1.com slug → substrings that identify our FastF1/Jolpica event name.
SLUG_HINTS: dict[str, tuple[str, ...]] = {
    "70th-anniversary": ("70th anniversary", "70th"),
    "abu-dhabi": ("abu dhabi",),
    "argentina": ("argentine", "argentina"),
    "australia": ("australian", "australia"),
    "austria": ("austrian", "austria"),
    "azerbaijan": ("azerbaijan",),
    "bahrain": ("bahrain",),
    "barcelona-catalunya": ("barcelona",),
    "belgium": ("belgian", "belgium"),
    "brazil": ("brazilian", "brazil", "sao paulo", "são paulo"),
    "britain": ("british", "britain"),
    "caesar-s-palace": ("caesars palace", "caesar"),
    "canada": ("canadian", "canada"),
    "china": ("chinese", "china"),
    "eifel": ("eifel",),
    "emilia-romagna": ("emilia romagna", "imola"),
    "europe": ("european", "europe"),
    "france": ("french", "france"),
    "germany": ("german", "germany"),
    "great-britain": ("british", "great britain", "britain"),
    "hungary": ("hungarian", "hungary"),
    "india": ("indian", "india"),
    "italy": ("italian",),
    "japan": ("japanese", "japan"),
    "korea": ("korean", "korea"),
    "las-vegas": ("las vegas",),
    "luxembourg": ("luxembourg",),
    "malaysia": ("malaysian", "malaysia"),
    "mexico": ("mexico", "mexican"),
    "miami": ("miami",),
    "monaco": ("monaco",),
    "morocco": ("moroccan", "morocco"),
    "netherlands": ("dutch", "netherlands"),
    "pacific": ("pacific",),
    "portugal": ("portuguese", "portugal"),
    "qatar": ("qatar",),
    "russia": ("russian", "russia"),
    "sakhir": ("sakhir",),
    "san-marino": ("san marino",),
    "sao-paulo": ("sao paulo", "são paulo", "brazilian"),
    "saudi-arabia": ("saudi",),
    "singapore": ("singapore",),
    "south-africa": ("south african", "south africa"),
    "south-korea": ("korean", "korea"),
    "spain": ("spanish", "madrid"),
    "madrid": ("madrid",),
    "styria": ("styrian", "styria"),
    "sweden": ("swedish", "sweden"),
    "switzerland": ("swiss", "switzerland"),
    "turkey": ("turkish", "turkey"),
    "tuscany": ("tuscan", "tuscany"),
    "united-states": ("united states",),
    "usa": ("united states", "usa"),
    "usa-east": ("united states",),
    "usa-west": ("united states west", "united states grand prix west", "us west"),
}


def _fold(text: str) -> str:
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(text.lower().replace("'", "").replace(".", "").split())


def _slug_matches(slug: str, event_name: str) -> bool:
    ev = _fold(event_name)
    if slug in {"united-states", "usa", "usa-east"} and "west" in ev:
        return False
    if slug in {"brazil", "sao-paulo"} and "anniversary" in ev:
        return False
    hints = SLUG_HINTS.get(slug)
    if hints:
        return any(h in ev for h in hints)
    token = slug.replace("-", " ")
    return token in ev or token.rstrip("n") in ev


def fetch_season_index(year: int) -> list[tuple[str, str]]:
    """Return unique (race_id, slug) pairs in page order."""
    url = RESULTS_INDEX.format(year=year)
    resp = requests.get(url, headers=UA, timeout=45)
    resp.raise_for_status()
    seen: set[tuple[str, str]] = set()
    out: list[tuple[str, str]] = []
    for match in HREF_RE.finditer(resp.text):
        href_year, race_id, slug = match.group(1), match.group(2), match.group(3)
        if int(href_year) != year:
            continue
        key = (race_id, slug)
        if key in seen:
            continue
        seen.add(key)
        out.append(key)
    return out


def match_official_results(
    year: int,
    race_names: dict[str, str],
    rounds: list[int],
    index: list[tuple[str, str]],
) -> list[dict[str, Any]]:
    unmatched = [(int(rnd), race_names.get(str(rnd), f"Round {rnd}")) for rnd in rounds]
    used: set[int] = set()
    results: list[dict[str, Any]] = []
    for race_id, slug in index:
        hit: tuple[int, str] | None = None
        for rnd, name in unmatched:
            if rnd in used:
                continue
            if _slug_matches(slug, name):
                hit = (rnd, name)
                break
        if hit is None:
            continue
        rnd, name = hit
        used.add(rnd)
        results.append(
            {
                "round": rnd,
                "name": name,
                "f1_id": int(race_id),
                "slug": slug,
                "url": RESULT_URL.format(year=year, race_id=race_id, slug=slug),
            }
        )
    results.sort(key=lambda r: int(r["round"]))
    return results


def official_links(year: int, race_names: dict[int, str]) -> dict[int, str]:
    """round -> formula1.com race-result URL. Seasons are cached once complete."""
    cache: dict[str, list[list[str]]] = {}
    if CACHE_PATH.is_file():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    key = str(year)
    pairs = cache.get(key, [])
    if len(pairs) < len(race_names) or (year == CURRENT_SEASON and not pairs):
        try:
            fetched = [list(p) for p in fetch_season_index(year)]
            time.sleep(0.3)
            if fetched and fetched != pairs:
                pairs = cache[key] = fetched
                CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
                CACHE_PATH.write_text(
                    json.dumps(cache, separators=(",", ":"), sort_keys=True), encoding="utf-8"
                )
        except Exception as exc:
            logger.warning("F1.com results index %d failed: %s", year, exc)
    names = {str(r): n for r, n in race_names.items()}
    rows = match_official_results(year, names, sorted(race_names), [(a, b) for a, b in pairs])
    return {int(r["round"]): str(r["url"]) for r in rows}
