# DeltaV

Formula 1 championships replayed round by round, rewritten with “What If?”, and every podium trio since 1950.

| Folder      | Role                                                      |
| ----------- | --------------------------------------------------------- |
| `site/`     | React (Vite) site, fully static, hosted on **Vercel**     |
| `pipeline/` | Python scripts that fetch results and write `site/public/data/` |

There is no server. The browser downloads one small results file per season and does all the scoring itself.

## Features

- **Standings**: championship chart and timing tower for drivers (1950–2026) and constructors (from 1958). Press play, pick a race on the chart, or drag across several races to total only those. Also **Formula 1.5** (midfield only, 2021–2026) and **Reversed** (finishing order flipped, retirements excluded).
- **What If?**: remove any drivers or teams, use another season’s points system, reverse the results, or combine them, for any season since 1950.
- **Podigami**: which three-driver podiums have happened, from 1950 on. Pick a driver to see a grid of every trio, or browse first-time trios by decade and year. Inspired by [NFL Scorigami](https://www.youtube.com/watch?v=9l5C8cGMueY).
- **Shareable links**: the address always describes what is on screen.

### Podium rules

- Finishing order is ignored. A podigami counts in the race where the trio first happened.
- Cars shared by several drivers (1950s) count every trio of three different people, one per step.
- The Indianapolis 500 counts from 1950 to 1960, when it was a championship round.
- 1983 Brazil has no trio: second place was left vacant after Keke Rosberg’s disqualification.

## Run locally

```bash
cd site
npm install
npm run dev
```

Checks: `npm test`, `npm run lint`, `npm run build`.

## Update the data

```bash
cd pipeline
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python precompute.py --current-only
```

Leave out `--current-only` to ingest every season. Other flags: `--skip-ingest`, `--skip-assets`, `--max-round N`. Commit the changes in `site/public/data/` to publish them.

`pipeline/static/` holds results that never change (1950–1979 results and podiums, formula1.com race ids).

## Deploy

On Vercel, set the root directory to `site`. Link previews use the production domain Vercel provides at build time; on another host, set `SITE_URL` (for example `https://example.com`) when building.

## How scoring works

`site/src/engine/scoring.ts` computes every view from the raw results, so all of them follow the same rules:

- Races where nobody was removed keep their official points, including half and double points.
- After a removal, everyone behind moves up and is rescored. Fastest-lap points (2019–2024) stay with the driver who earned them.
- Dropped scores (1950–1990) and championship exclusions are applied.
- Before 1980: drivers who shared a car split its points, the fastest lap scored a point (1950–1959), Formula 2 cars are passed over, and constructors scored only with their best car (1958–1978).
