/**
 * Championship scoring, entirely client-side.
 *
 * Takes one season's raw results and a scenario, and returns progressive standings.
 * Every view of the site (official, Formula 1.5, Reversed, What If) is this one function.
 */

/** [driverIdx, teamIdx, grid (0 = pit lane), position, points, dnf] */
export type ResultRow = [number, number, number, number, number, 0 | 1]

export interface SeasonFile {
  season: number
  rounds: { r: number; name: string; short: string; country: string; url: string | null }[]
  teams: [name: string, color: string][]
  drivers: [code: string, name: string, image: string | null][]
  sessions: { r: number; s: 'R' | 'S'; x: ResultRow[] }[]
  notes: string[]
  f15Notes: string[]
  dsqDrivers: string[]
  dsqTeams: string[]
}

export interface ScoringRules {
  race: number[]
  sprint: number[]
  label: string
  /** A top-ten finisher with the fastest lap scored one extra point. */
  fastestLap?: boolean
  /** Only the best N race results count (drivers). */
  bestN?: number
  /** [size of first part, best from first part, best from the rest] (drivers). */
  split?: [number, number, number]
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
  /** Winning driver id by round. */
  winners: Map<number, string>
}

export const round1 = (v: number) => Math.round((v + Number.EPSILON) * 10) / 10

function multiplier(rows: ResultRow[], schedule: number[]): number {
  const winner = rows.find((r) => r[3] === 1)
  if (!winner || !schedule[0]) return 1
  const ratio = winner[4] / schedule[0]
  if (Math.abs(ratio - 0.5) < 0.06) return 0.5
  if (Math.abs(ratio - 2) < 0.06) return 2
  // 26/25 is a win plus the fastest-lap point.
  if (ratio >= 0.9 && ratio <= 1.1) return 1
  return ratio
}

const award = (schedule: number[], place: number, mult: number) =>
  place > 0 && place <= schedule.length ? round1(schedule[place - 1] * mult) : 0

/** Apply a scenario to one session. `place` 0 means unclassified. */
function transform(
  rows: ResultRow[],
  isRace: boolean,
  native: ScoringRules,
  foreign: ScoringRules | null,
  isRemoved: (r: ResultRow) => boolean,
  reversed: boolean,
): ResultRow[] {
  const nativeSchedule = isRace || !native.sprint.length ? native.race : native.sprint
  const mult = multiplier(rows, nativeSchedule)
  let out = rows

  // The fastest-lap point travels with its holder, as long as they stay in the top ten.
  const bonusHolder =
    isRace && native.fastestLap && (!foreign || foreign.fastestLap)
      ? rows.find((r) => r[4] - award(nativeSchedule, r[3], mult) === 1)?.[0]
      : undefined
  const score = (schedule: number[], driver: number, place: number) =>
    award(schedule, place, mult) + (driver === bonusHolder && place > 0 && place <= 10 ? 1 : 0)

  const kept = rows.filter((r) => !isRemoved(r))
  if (kept.length !== rows.length) {
    const grid = new Map(
      [...kept]
        .sort((a, b) => (a[2] || 999) - (b[2] || 999) || a[3] - b[3])
        .map((r, i) => [r[0], i + 1]),
    )
    out = [...kept]
      .sort((a, b) => a[3] - b[3])
      .map((r, i) => [
        r[0],
        r[1],
        isRace ? grid.get(r[0])! : r[2],
        i + 1,
        score(nativeSchedule, r[0], i + 1),
        r[5],
      ])
  }

  if (reversed) {
    const classified = out.filter((r) => !r[5]).sort((a, b) => a[3] - b[3])
    const n = classified.length
    out = [
      ...classified.map((r, i): ResultRow => {
        const place = n - i
        return [r[0], r[1], r[2], place, score(nativeSchedule, r[0], place), r[5]]
      }),
      ...out.filter((r) => r[5]).map((r): ResultRow => [r[0], r[1], r[2], 0, 0, 1]),
    ]
  }

  if (foreign) {
    const schedule = isRace ? foreign.race : foreign.sprint
    out = out.map((r) => [r[0], r[1], r[2], r[3], score(schedule, r[0], r[3]), r[5]])
  }
  return out
}

/** Which race results count, as indexes into `gains`. */
function keptRaces(gains: number[], rules: ScoringRules): Set<number> | null {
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

function accumulate(gains: number[], stages: Stage[], rules: ScoringRules | null) {
  const races: number[] = []
  const raceStage: number[] = []
  let sprints = 0
  const points = stages.map((stage, i) => {
    if (stage.kind === 'sprint') sprints = round1(sprints + gains[i])
    else {
      races.push(gains[i])
      raceStage.push(i)
    }
    const kept = rules && keptRaces(races, rules)
    const total = races.reduce((sum, p, k) => (!kept || kept.has(k) ? sum + p : sum), 0)
    return round1(round1(total) + sprints)
  })
  const kept = rules && keptRaces(races, rules)
  return { points, dropped: kept ? raceStage.filter((_, k) => !kept.has(k)) : [] }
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

const DROPPED_NOTE = 'Hollow markers show results that were dropped. Constructors counted all results.'

export function computeBoard(file: SeasonFile, index: SeasonIndex, scenario: Scenario = {}): Board {
  const native = index.seasons[file.season]
  const borrowed = scenario.pointsFrom ? index.seasons[scenario.pointsFrom] : null
  const foreign = borrowed && !sameScoring(native, borrowed) ? borrowed : null
  const hasCounting = (r: ScoringRules | null) => Boolean(r?.bestN || r?.split)
  // A season keeps its own dropped-scores rule; otherwise it inherits the borrowed one.
  const counting = !hasCounting(native) && foreign && hasCounting(foreign) ? foreign : native

  const goneDrivers = new Set(scenario.removeDrivers)
  const goneTeams = new Set(scenario.removeTeams)
  const isRemoved = (r: ResultRow) =>
    goneDrivers.has(file.drivers[r[0]][0]) || goneTeams.has(file.teams[r[1]][0])

  const shortByRound = new Map(file.rounds.map((r) => [r.r, r.short]))
  const sessions = file.sessions
    .map((session) => ({
      ...session,
      x: transform(
        session.x,
        session.s === 'R',
        native,
        foreign,
        isRemoved,
        Boolean(scenario.reversed),
      ),
    }))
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
  const winners = new Map<number, string>()

  sessions.forEach(({ r: round, s, x }, stage) => {
    const isRace = s === 'R'
    for (const [d, t, grid, place, points, dnf] of x) {
      byDriver[d].lastTeam = t
      for (const acc of [byDriver[d], byTeam[t]]) {
        // Someone who never took a classified place (all DNFs, reversed) is not listed.
        if (place > 0) acc.seen = true
        acc.gains[stage] = round1(acc.gains[stage] + points)
        if (!isRace) continue
        if (place > 0) acc.places[stage].push(place)
        if (place === 1) acc.wins++
        if (place > 0 && place <= 3) acc.podiums++
        if (grid === 1) acc.poles++
        acc.dnfs += dnf
      }
      if (isRace && place === 1) winners.set(round, file.drivers[d][0])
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
        ...accumulate(gains, stages, counting),
        disqualified: file.dsqDrivers.includes(code),
        ...rest,
      },
    ]
  })
  const teams = file.teams.flatMap(([name, color], i): Entity[] => {
    const { gains, lastTeam: _, seen, ...rest } = byTeam[i]
    if (!seen || !name) return []
    return [
      {
        id: name,
        name,
        color,
        ...accumulate(gains, stages, null),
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
  if (counting.split) {
    const [size, a, b] = counting.split
    notes.push(
      `Only each driver's best ${a} results from the first ${size} races and best ${b} from the rest counted. ${DROPPED_NOTE}`,
    )
  } else if (counting.bestN) {
    notes.push(`Only each driver's best ${counting.bestN} race results counted. ${DROPPED_NOTE}`)
  }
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
  const surname = name.trim().split(/\s+/).at(-1) ?? code
  return surname
    .normalize('NFKD')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase()
}

/** True when two seasons score identically, so borrowing changes nothing. */
export function sameScoring(a: ScoringRules, b: ScoringRules): boolean {
  const key = (r: ScoringRules) => JSON.stringify([r.race, r.sprint, r.bestN, r.split, r.fastestLap])
  return key(a) === key(b)
}
