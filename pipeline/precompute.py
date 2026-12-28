"""Refresh everything the site shows: driver photos -> race results -> site/public/data."""

from __future__ import annotations

import argparse
import logging
import sys
import time

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skip-ingest", action="store_true", help="Use the results already on disk")
    parser.add_argument("--skip-assets", action="store_true", help="Skip the driver photo refresh")
    parser.add_argument("--current-only", action="store_true", help="Ingest the current season only")
    parser.add_argument("--max-round", type=int, default=None, help="Last round of 2026 to ingest")
    args = parser.parse_args()
    started = time.monotonic()

    from export_site import export_site
    from ingest import ingest, load_sessions

    if not args.skip_assets:
        logger.info("Driver photos")
        from assets import build_drivers_json

        build_drivers_json(use_openf1=True)

    if not args.skip_ingest:
        logger.info("Race results")
        try:
            ingest(current_season_only=args.current_only, max_round_2026=args.max_round)
        except Exception as exc:
            logger.error("Ingest failed, using the results already on disk: %s", exc)

    sessions = load_sessions()
    if sessions.empty:
        logger.error("No race results on disk. Run without --skip-ingest first.")
        return 1

    logger.info("Site data")
    export_site(sessions)
    logger.info("Done in %.1fs", time.monotonic() - started)
    return 0


if __name__ == "__main__":
    sys.exit(main())
