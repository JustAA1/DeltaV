/**
 * Championship scoring, entirely client-side.
 *
 * Takes one season's raw results and a scenario, and returns progressive standings.
 * Every view of the site (official, Formula 1.5, Reversed, What If) is this one function.
 */

/**
 * [driverIdx, teamIdx, grid (0 = pit lane), position, points, dnf, share, bonus]
 *
 * Before 1980 only: `share` is the driver's part of the car's points and `bonus` the fastest-lap
 * points inside `points`. Share 0 couldn't score, so the next car inherits; share -1 couldn't
 * score and its place's points were lost. Drivers sharing a car share its position,
 * and one driver can appear twice in a race.
 */
export type ResultRow = [number, number, number, number, number, 0 | 1, share?: number, bonus?: number]

export interface SeasonFile {
  season: number
  rounds: { r: number; name: string; short: string; country: string; url: string | null }[]
  teams: [name: string, color: string][]
  drivers: [code: string, name: string, image: string | null][]
  /** `noTeams`: didn't count for constructors (Indianapolis 500). */
  sessions: { r: number; s: 'R' | 'S'; x: ResultRow[]; noTeams?: boolean }[]
  notes: string[]
  f15Notes: string[]
  dsqDrivers: string[]
  dsqTeams: string[]
}

/** Which results count. */
interface Counting {
  /** Only the best N race results count. */
  bestN?: number
  /** [size of first part, best from first part, best from the rest]. */
  split?: [number, number, number]
}

/** The dropped-score fields apply to drivers. */
export interface ScoringRules extends Counting {
  race: number[]
  sprint: number[]
  label: string
  /** One extra point for the fastest lap, for anyone or only for a top-ten finisher. */
  fastestLap?: 'any' | 'top10'
  /** Constructors scored with their best car only (1958-1978), sometimes on their own table. */
  bestCar?: Counting & { race?: number[] }
  /** There was no Constructors' Championship yet. */
  noTeams?: boolean
}

export interface SeasonIndex {
  current: number
  f15: { start: number; teams: string[] }
  seasons: Record<string, ScoringRules>
}

export interface Scenario {
  removeDrivers?: string[]
  removeTeams?: string[]
  /** Score with this year's points system. */
  pointsFrom?: number
  /** Last classified car wins; DNFs score nothing. */
  reversed?: boolean
}

export interface Stage {
  id: string
  round: number
  kind: 'race' | 'sprint'
  label: string
}

export interface Entity {
  id: string
  code?: string
  name: string
  team?: string
  color: string
  image?: string | null
  /** Points scored at each stage, before any dropped-score rule. */
  gains: number[]
  /** Cumulative counting points, one per stage. */
  points: number[]
  /** Stage indexes whose points were dropped under a best-N rule. */
  dropped: number[]
  disqualified: boolean
  /** Race finishing places per stage (sprints stay empty; two cars for teams). */
  places: number[][]
  wins: number
  poles: number
  podiums: number
  dnfs: number
}

export interface Board {
  season: number
  stages: Stage[]
  drivers: Entity[]
  teams: Entity[]
  notes: string[]
  /** Winning driver ids by round; more than one when they shared the car. */
  winners: Map<number, string[]>
}

export const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

function multiplier(rows: ResultRow[], schedule: number[]): number {
  // Drivers who shared the winning car split its points.
  const won = rows.reduce((sum, r) => (r[3] === 1 ? sum + r[4] - (r[7] ?? 0) : sum), 0)
  if (!won || !schedule[0]) return 1
  const ratio = won / schedule[0]
  if (Math.abs(ratio - 0.5) < 0.06) return 0.5
  if (Math.abs(ratio - 2) < 0.06) return 2
  // 26/25 is a win plus the fastest-lap point.
  if (ratio >= 0.9 && ratio <= 1.1) return 1
  return ratio
}

const award = (schedule: number[], place: number, mult: number) =>
  place > 0 && place <= schedule.length ? round2(schedule[place - 1] * mult) : 0

const shareOf = (r: ResultRow) => r[6] ?? 1

/** Scoring place of each finishing position that could score. */
function scoringPlaces(rows: ResultRow[]): Map<number, number> {
  const cars = new Map<number, { scores: boolean; holds: boolean }>()
  for (const r of rows) {
    if (r[3] <= 0) continue
    const car = cars.get(r[3]) ?? { scores: false, holds: false }
    if (shareOf(r) > 0) car.scores = true
    if (shareOf(r) !== 0) car.holds = true
    cars.set(r[3], car)
  }
  const places = new Map<number, number>()
  let skipped = 0
  for (const [place, car] of [...cars].sort((a, b) => a[0] - b[0])) {
    if (car.scores) places.set(place, place - skipped)
    else if (!car.holds) skipped++
  }
  return places
}

/** Number the distinct values of `key` 1, 2, 3… in the order given, so shared cars stay level. */
function renumber(rows: ResultRow[], key: (r: ResultRow) => number | string) {
  const seen = new Map<number | string, number>()
  for (const r of rows) if (!seen.has(key(r))) seen.set(key(r), seen.size + 1)
  return (r: ResultRow) => seen.get(key(r))!
}

/** Apply a scenario to one session. `place` 0 means unclassified. */
function transform(
  rows: ResultRow[],
  isRace: boolean,
  native: ScoringRules,
  foreign: ScoringRules | null,
  isRemoved: (r: ResultRow) => boolean,
  reversed: boolean,
): { rows: ResultRow[]; mult: number } {
  const nativeSchedule = isRace || !native.sprint.length ? native.race : native.sprint
  const mult = multiplier(rows, nativeSchedule)
  let out = rows

  // The fastest-lap point travels with its holder, if the rules in use would award it.
  const lapRule = isRace && native.fastestLap && (foreign ?? native).fastestLap
  const holder =
    lapRule && native.fastestLap === 'top10'
      ? rows.find((r) => r[4] - award(nativeSchedule, r[3], mult) === 1)?.[0]
      : undefined
  const bonus = (r: ResultRow) =>
    !lapRule || r[3] <= 0 || (lapRule === 'top10' && r[3] > 10)
      ? 0
      : (r[7] ?? (r[0] === holder ? 1 : 0))

  const rescore = (list: ResultRow[], schedule: number[]) => {
    const places = scoringPlaces(list)
    const shares = new Map<number, number>()
    for (const r of list) shares.set(r[3], (shares.get(r[3]) ?? 0) + Math.abs(shareOf(r)))
    return list.map((r): ResultRow => {
      const share = Math.max(0, shareOf(r)) / (shares.get(r[3]) || 1)
      const scored = award(schedule, places.get(r[3]) ?? 0, mult) * share
      return [r[0], r[1], r[2], r[3], round2(scored + bonus(r)), r[5], r[6], r[7]]
    })
  }
  const moved = (r: ResultRow, grid: number, place: number): ResultRow => [
    r[0], r[1], grid, place, 0, r[5], r[6], r[7],
  ]

  const kept = rows.filter((r) => !isRemoved(r))
  if (kept.length !== rows.length) {
    const byGrid = [...kept].sort((a, b) => (a[2] || 999) - (b[2] || 999) || a[3] - b[3])
    const grid = renumber(byGrid, (r) => r[2] || `pit${r[3]}`)
    const byPlace = [...kept].sort((a, b) => a[3] - b[3])
    const place = renumber(byPlace, (r) => r[3])
    out = rescore(
      byPlace.map((r) => moved(r, isRace ? grid(r) : r[2], place(r))),
      nativeSchedule,
    )
  }

  if (reversed) {
    const classified = out.filter((r) => !r[5]).sort((a, b) => b[3] - a[3])
    const place = renumber(classified, (r) => r[3])
    out = rescore(
      [
        ...classified.map((r) => moved(r, r[2], place(r))),
        ...out.filter((r) => r[5]).map((r) => moved(r, r[2], 0)),
      ],
      nativeSchedule,
    )
  }

  if (foreign) out = rescore(out, isRace ? foreign.race : foreign.sprint)
  return { rows: out, mult }
}

/** Which race results count, as indexes into `gains`. */
function keptRaces(gains: number[], rules: Counting): Set<number> | null {
  const best = (from: number, to: number, n: number) =>
    gains
      .map((p, i) => ({ p, i }))
      .slice(from, to)
      .sort((a, b) => b.p - a.p || a.i - b.i)
      .slice(0, n)
      .map((x) => x.i)
  if (rules.split) {
    const [size, first, rest] = rules.split
    return new Set([...best(0, size, first), ...best(size, gains.length, rest)])
  }
  if (rules.bestN) return new Set(best(0, gains.length, rules.bestN))
  return null
}

function accumulate(gains: number[], stages: Stage[], rules: Counting | null) {
  const races: number[] = []
  const raceStage: number[] = []
  let sprints = 0
  const points = stages.map((stage, i) => {
    if (stage.kind === 'sprint') sprints = round2(sprints + gains[i])
    else {
      races.push(gains[i])
      raceStage.push(i)
    }
    const kept = rules && keptRaces(races, rules)
    const total = races.reduce((sum, p, k) => (!kept || kept.has(k) ? sum + p : sum), 0)
    return round2(round2(total) + sprints)
  })
  const kept = rules && keptRaces(races, rules)
  return { points, dropped: kept ? raceStage.filter((i, k) => !kept.has(k) && gains[i] > 0) : [] }
}

/** FIA dead-heat rule: points, then most wins, most seconds, and so on. */
export function compareAt(a: Entity, b: Entity, stage: number): number {
  const diff = (b.points[stage] ?? 0) - (a.points[stage] ?? 0)
  if (diff) return diff
  const tally = (e: Entity) => {
    const counts: number[] = []
    for (let i = 0; i <= stage; i++)
      for (const p of e.places[i] ?? []) counts[p] = (counts[p] ?? 0) + 1
    return counts
  }
  const ca = tally(a)
  const cb = tally(b)
  for (let p = 1; p < Math.max(ca.length, cb.length); p++) {
    const d = (cb[p] ?? 0) - (ca[p] ?? 0)
    if (d) return d
  }
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
}

export const sortAt = (entities: Entity[], stage: number) =>
  [...entities].sort((a, b) => compareAt(a, b, stage))

/** Championship place by id. Disqualified entries get no place. */
export function ranksAt(entities: Entity[], stage: number): Map<string, number> {
  return new Map(
    sortAt(
      entities.filter((e) => !e.disqualified),
      stage,
    ).map((e, i) => [e.id, i + 1]),
  )
}

/** The same entries scored on stages `from` to `to` alone. Every point scored counts. */
export function between(entities: Entity[], from: number, to: number): Entity[] {
  return entities.map((e) => {
    let sum = 0
    const inside = (i: number) => i >= from && i <= to
    return {
      ...e,
      points: e.gains.map((g, i) => (inside(i) ? (sum = round2(sum + g)) : sum)),
      places: e.places.map((p, i) => (inside(i) ? p : [])),
      dropped: [],
    }
  })
}

/** Value partway between stages. Before the first stage everything is zero. */
export function valueAt(values: number[], head: number): number {
  const i = Math.floor(head)
  const a = values[i] ?? 0
  return head === i ? a : a + ((values[i + 1] ?? a) - a) * (head - i)
}

const drops = (r: Counting | null | undefined) => Boolean(r?.bestN || r?.split)

function countingNote(rules: Counting, who: string): string {
  if (rules.split) {
    const [size, a, b] = rules.split
    return `Only ${who} best ${a} results from the first ${size} races and best ${b} from the rest counted.`
  }
  return `Only ${who} best ${rules.bestN} race results counted.`
}

export function computeBoard(file: SeasonFile, index: SeasonIndex, scenario: Scenario = {}): Board {
  const native = index.seasons[file.season]
  const borrowed = scenario.pointsFrom ? index.seasons[scenario.pointsFrom] : null
  const foreign = borrowed && !sameScoring(native, borrowed) ? borrowed : null
  // A season keeps its own dropped-scores rule; otherwise it inherits the borrowed one.
  const counting = !drops(native) && foreign && drops(foreign) ? foreign : native
  const bestCar = native.bestCar ?? foreign?.bestCar
  const teamTable = foreign?.bestCar?.race ?? foreign?.race ?? native.bestCar?.race ?? native.race

  const goneDrivers = new Set(scenario.removeDrivers)
  const goneTeams = new Set(scenario.removeTeams)
  const isRemoved = (r: ResultRow) =>
    goneDrivers.has(file.drivers[r[0]][0]) || goneTeams.has(file.teams[r[1]][0])

  const shortByRound = new Map(file.rounds.map((r) => [r.r, r.short]))
  const sessions = file.sessions
    .map(({ x, ...session }) => {
      const { rows, mult } = transform(
        x,
        session.s === 'R',
        native,
        foreign,
        isRemoved,
        Boolean(scenario.reversed),
      )
      return { ...session, x: rows, mult }
    })
    .filter((session) => session.x.some((r) => r[3] > 0))

  const stages: Stage[] = sessions.map(({ r, s }) => ({
    id: s === 'S' ? `${r}S` : String(r),
    round: r,
    kind: s === 'S' ? 'sprint' : 'race',
    label: s === 'S' ? `${shortByRound.get(r)} Sprint` : (shortByRound.get(r) ?? `R${r}`),
  }))

  const blank = () => ({
    gains: stages.map(() => 0),
    places: stages.map((): number[] => []),
    wins: 0,
    poles: 0,
    podiums: 0,
    dnfs: 0,
    lastTeam: -1,
    seen: false,
  })
  const byDriver = file.drivers.map(blank)
  const byTeam = file.teams.map(blank)
  const winners = new Map<number, string[]>()

  sessions.forEach(({ r: round, s, x, mult, noTeams }, stage) => {
    const isRace = s === 'R'
    // A shared car counts once for its team, and a driver of two cars once for themselves.
    const counted = new Set<string>()
    const once = (key: string) => !counted.has(key) && Boolean(counted.add(key))
    for (const [d, t, grid, place, points, dnf] of [...x].sort((a, b) => a[3] - b[3])) {
      byDriver[d].lastTeam = t
      const both = [
        { acc: byDriver[d], who: `d${d}`, car: `d${d}` },
        { acc: byTeam[t], who: `t${t}`, car: `t${t}/${place || `out${d}`}` },
      ]
      for (const { acc, who, car } of noTeams ? both.slice(0, 1) : both) {
        // Someone who never took a classified place (all DNFs, reversed) is not listed.
        if (place > 0) acc.seen = true
        acc.gains[stage] = round2(acc.gains[stage] + points)
        if (!isRace) continue
        if (grid === 1 && once(`pole ${who}`)) acc.poles++
        if (!once(`car ${car}`)) continue
        if (place > 0) acc.places[stage].push(place)
        if (place === 1) acc.wins++
        if (place > 0 && place <= 3) acc.podiums++
        acc.dnfs += dnf
      }
      if (isRace && place === 1) winners.set(round, [...(winners.get(round) ?? []), file.drivers[d][0]])
    }
    if (bestCar && !noTeams) {
      const table = isRace ? teamTable : (foreign ?? native).sprint
      const best = new Map<number, number>()
      const places = scoringPlaces(x)
      for (const r of x) {
        const place = places.get(r[3])
        if (place) best.set(r[1], Math.min(place, best.get(r[1]) ?? Infinity))
      }
      byTeam.forEach((acc, t) => (acc.gains[stage] = award(table, best.get(t) ?? 0, mult)))
    }
  })

  const last = stages.length - 1
  const drivers = file.drivers.flatMap(([code, name, image], i): Entity[] => {
    const { gains, lastTeam, seen, ...rest } = byDriver[i]
    if (!seen) return []
    const [team, color] = file.teams[lastTeam]
    return [
      {
        id: code,
        code: tricode(code, name),
        name,
        team,
        color,
        image,
        gains,
        ...accumulate(gains, stages, counting),
        disqualified: file.dsqDrivers.includes(code),
        ...rest,
      },
    ]
  })
  const teams = file.teams.flatMap(([name, color], i): Entity[] => {
    const { gains, lastTeam: _, seen, ...rest } = byTeam[i]
    if (!seen || !name || native.noTeams) return []
    return [
      {
        id: name,
        name,
        color,
        gains,
        ...accumulate(gains, stages, bestCar ?? null),
        disqualified: file.dsqTeams.includes(name),
        ...rest,
      },
    ]
  })

  const notes: string[] = []
  if (scenario.reversed)
    notes.push(
      'Finishing order is reversed among classified drivers. DNFs are left out of the flip and score nothing.',
    )
  if (drops(counting))
    notes.push(
      `${countingNote(counting, 'each driver’s')} Hollow markers show results that were dropped.${
        native.noTeams || drops(bestCar) ? '' : ' Constructors counted all results.'
      }`,
    )
  if (native.noTeams) notes.push('The Constructors’ Championship began in 1958.')
  else if (bestCar)
    notes.push(
      `Constructors scored only with their best car in each race.${
        drops(bestCar) ? ` ${countingNote(bestCar, 'their')}` : ''
      }`,
    )
  notes.push(...file.notes)

  return {
    season: file.season,
    stages,
    drivers: sortAt(drivers, last),
    teams: sortAt(teams, last),
    notes,
    winners,
  }
}

/** Official three-letter code, or the first three letters of the surname for older drivers. */
export function tricode(code: string, name: string): string {
  if (code.length === 3) return code
  const surname = name.replace(/,? Jr\.?$/, '').trim().split(/\s+/).at(-1) ?? code
  return surname
    .normalize('NFKD')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
}

/** True when two seasons score identically, so borrowing changes nothing. */
export function sameScoring(a: ScoringRules, b: ScoringRules): boolean {
  const key = (r: ScoringRules) => JSON.stringify([r.race, r.sprint, r.bestN, r.split, r.fastestLap, r.bestCar])
  return key(a) === key(b)
}
