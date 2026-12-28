/** Podigami: a trio of drivers sharing a podium for the first time ever. Order is ignored. */

export interface PodiumFile {
  drivers: [id: string, code: string, name: string, image: string | null][]
  teams: [name: string, color: string][]
  races: [
    year: number,
    round: number,
    event: string,
    short: string,
    country: string,
    url: string | null,
    podium: [place: number, driver: number, team: number][],
    note: string | null,
  ][]
  /** Drivers racing this season who have been on a podium. */
  active: number[]
}

export interface Driver {
  id: string
  code: string
  name: string
  image: string | null
  active: boolean
  /** Races finished on the podium. */
  podiums: number
}

export interface Race {
  key: string
  year: number
  round: number
  event: string
  short: string
  url: string | null
  podium: { place: number; driver: Driver; team: string; color: string }[]
  note: string | null
  /** Two or more drivers shared a car on this podium (1950s). */
  shared: boolean
  indy: boolean
  trios: Trio[]
  /** Trios appearing here for the first time ever. */
  firsts: Trio[]
}

export interface Trio {
  key: string
  drivers: Driver[]
  /** Oldest first. */
  races: Race[]
}

export interface Podigami {
  drivers: Map<string, Driver>
  races: Race[]
  trios: Map<string, Trio>
}

export const trioKey = (ids: string[]) => [...ids].sort().join('+')

/** e.g. "Lewis Hamilton (HAM)". Older codes repeat, so the name always leads. */
export const fullLabel = (d: Driver) => `${d.name} (${d.code})`

export function buildPodigami(file: PodiumFile): Podigami {
  const active = new Set(file.active)
  const drivers = file.drivers.map(([id, code, name, image], i): Driver => ({
    id,
    code,
    name,
    image,
    active: active.has(i),
    podiums: 0,
  }))
  const trios = new Map<string, Trio>()

  const races = file.races.map(([year, round, event, short, , url, rows, note]): Race => {
    const on = [1, 2, 3].map((place) => rows.filter((r) => r[0] === place).map((r) => drivers[r[1]]))
    const race: Race = {
      key: `${year}-${round}`,
      year,
      round,
      event,
      short,
      url,
      podium: rows.map(([place, d, t]) => ({
        place,
        driver: drivers[d],
        team: file.teams[t][0],
        color: file.teams[t][1],
      })),
      note,
      shared: on.some((step) => step.length > 1),
      indy: event === 'Indianapolis 500',
      trios: [],
      firsts: [],
    }
    for (const d of new Set(rows.map((r) => drivers[r[1]]))) d.podiums++

    // Shared cars put several drivers on one step: every combination of three people counts.
    for (const a of on[0])
      for (const b of on[1])
        for (const c of on[2]) {
          if (a === b || b === c || a === c) continue
          const key = trioKey([a.id, b.id, c.id])
          let trio = trios.get(key)
          if (!trio) {
            trio = { key, drivers: [a, b, c], races: [] }
            trios.set(key, trio)
          }
          // The same three can combine twice in one race (1955 Argentina).
          if (trio.races.includes(race)) continue
          if (!trio.races.length) race.firsts.push(trio)
          trio.races.push(race)
          race.trios.push(trio)
        }
    return race
  })

  return { drivers: new Map(drivers.map((d) => [d.id, d])), races, trios }
}

export interface Partner {
  driver: Driver
  /** Distinct trios with the chosen driver. */
  trios: Trio[]
  /** Podiums shared with the chosen driver. */
  shared: number
}

/** Everyone who has shared a podium trio with `driver`, most often first. */
export function partnersOf(data: Podigami, driver: Driver): Partner[] {
  const map = new Map<Driver, { trios: Trio[]; races: Set<Race> }>()
  for (const trio of data.trios.values()) {
    if (!trio.drivers.includes(driver)) continue
    for (const d of trio.drivers) {
      if (d === driver) continue
      const entry = map.get(d) ?? { trios: [], races: new Set() }
      entry.trios.push(trio)
      for (const r of trio.races) entry.races.add(r)
      map.set(d, entry)
    }
  }
  return [...map]
    .map(([d, { trios, races }]) => ({ driver: d, trios, shared: races.size }))
    .sort((a, b) => b.shared - a.shared || b.trios.length - a.trios.length || a.driver.name.localeCompare(b.driver.name))
}

export interface Tally {
  driver: Driver
  podiums: number
  firsts: number
}

/** Who made podiums and first-time trios across a set of races. */
export function tally(races: Race[]): Tally[] {
  const map = new Map<Driver, Tally>()
  const get = (d: Driver) => {
    let t = map.get(d)
    if (!t) map.set(d, (t = { driver: d, podiums: 0, firsts: 0 }))
    return t
  }
  for (const race of races) {
    for (const d of new Set(race.podium.map((p) => p.driver))) get(d).podiums++
    for (const trio of race.firsts) for (const d of trio.drivers) get(d).firsts++
  }
  return [...map.values()].sort((a, b) => b.firsts - a.firsts || b.podiums - a.podiums)
}

export const decadeOf = (year: number) => `${Math.floor(year / 10) * 10}s`
