# DeltaV revamp plan

Living document. Last updated 2026-12-29.

## Decided

- **Keep** the progressive leaderboard and the What If system.
- **What If runs in the browser.** Port the scoring logic from Python to TypeScript, load compact session results, and remove the hardcoded result files (and later `api/`).
- **Design direction: timing tower** (ranked rows, team color bars, monospace numbers). Can change later.
- **Mobile friendly** throughout.
- **Podigami gets a new visual** based on the per-driver grid:
  - Hovering a square previews the most recent podium for that trio.
  - Clicking a square lists every podium for the trio, newest first by default, with a toggle for oldest first.
  - Each podium in the list links to the official formula1.com race result.
  - (Suggested for phones, which have no hover: first tap previews, then "See all".)
- **Podigami covers 1950 onward** (757 trios, up from 449).
  - Shared cars: count every trio of three different drivers, one per podium step, marked "shared drive".
  - The Indianapolis 500 (1950-60) counts, with a label.
  - 1983 Brazil: show Piquet / vacant / Lauda with a note on Rosberg's disqualification. A one-race correction over the source data; it forms no trio.
- **No StatMuse-style search** in this revamp.
- **Replays are removed entirely.**
- **No lap telemetry comparison** (nothing from GP Tempo's core features).
- **Podigami grid:** top partners shown by default, with expand to all.
  - Picking drivers shows full name and three-letter code, e.g. "Lewis Hamilton (HAM)".
- **Podigami decades tab:** a view switch within Podigami.
  - Starts with all decades; pick a decade to see each year.
  - Click through to see who, how many and which races.
  - (Assumed: a podigami counts in the period its trio happened for the first time ever.)
- **Shareable URLs:** the current view is stored in the address.
- **Link embeds** (Discord and similar): basic site info, title, description and image.
- **Mobile:** bottom tab bar; progressive chart highlights the top five.
- **Easy navigation inside the site:** in-page back links and breadcrumbs at every level, so nobody needs the browser's back button.

## Status

Built on the `revamp` branch, 2026-12-28 (not yet deployed):

- [x] What If in the browser (`site/src/engine/scoring.ts`), checked against the Python output
- [x] Timing tower design, bottom tab bar, shareable URLs, in-page back links, link embed
- [x] Standings (official, Formula 1.5, Reversed)
- [x] Podigami: 1950 data, grid, podium lists, decades view
- [x] Replays, `api/` and precomputed results removed
- [ ] Deploy, then check a link preview in Discord on the real domain

## Scoring changes made during the build

- 2021 sprints use the real 3-2-1 table; they were being rescored with 8-7-6-…-1.
- Pit-lane starters no longer inherit pole when someone is removed.
- Ties on points are broken correctly when one driver has fewer results.
- Races where nobody was removed keep their official points.
- Fastest-lap points (2019–2024) stay with the driver who earned them.

## After launch (branch `leaderboard-controls`, not merged yet)

- Leaderboard: smooth playback, click (not hover) to pick a race, drag to total a range of races.
- Site-made year picker: one row per decade, every season visible at once.
- What If wording: "What if… X didn't race in Y?", presets under "Try these".
- Podigami bar numbers sit a fixed distance above each bar.
- GitHub link removed from the header.
- **Championships go back to 1950** (were 1980). Constructors start in 1958, when that title began.
  - Checked against formula1.com: 50 of 52 tables from 1950–1979 are identical. Exceptions: Fangio 1953 (28 here and in Jolpica, 27.5 there) and Porsche 1960 (1 point here, unlisted there).
  - Seasons with more than 45 entrants color only the top ten by default.
  - Known limit: F2 cars finishing outside the points can't be told apart in the source, so a What If that promotes one could give it points.

## Ideas not built

- Per-page link previews (would need a Vercel function; today every link shows the same site card).

## Research notes: podium quirks

Source: Jolpica API, every P1–P3 result 1950–2026 (1,172 races).

- 18 races have other than one driver per podium step, all 1950–1960, from shared cars.
- Shared wins: 1951 France (Fangio, Fagioli), 1956 Argentina (Musso, Fangio), 1957 Britain (Brooks, Moss).
- 1955 Argentina: 7 podium entries, 5 drivers. Farina and Trintignant are each credited with both 2nd and 3rd.
- Shared drives scored points until 1957, none from 1958.
- 1960 Argentina: Moss and Trintignant shared 3rd, 0 points.
- 1983 Brazil: Rosberg disqualified from 2nd and the place was not awarded. Jolpica (and so DeltaV) lists Lauda 2nd and Laffite 3rd, though their points (4 and 3) match 3rd and 4th.
- DeltaV's 844 races from 1980 match Jolpica's P1–P3 exactly.

## Research notes: Podigami grid size (1950–2026)

| Driver | Partners | Trios | Grid squares |
| --- | --- | --- | --- |
| Hamilton | 30 | 74 | 435 |
| M. Schumacher | 31 | 75 | 465 |
| Alonso | 25 | 45 | 300 |
| Verstappen | 19 | 48 | 171 |

Median podium driver: 6 partners. 158 of 219 have 12 or fewer.
