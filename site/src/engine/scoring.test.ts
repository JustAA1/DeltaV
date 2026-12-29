import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { between, computeBoard, round2, valueAt, type Board, type Scenario } from './scoring.ts'

const data = new URL('../../public/data/', import.meta.url)
const load = (path: string) => JSON.parse(readFileSync(new URL(path, data), 'utf8'))
const index = load('index.json')
const board = (season: number, scenario?: Scenario): Board =>
  computeBoard(load(`season/${season}.json`), index, scenario)
const total = (b: Board, name: string) => {
  const e = [...b.drivers, ...b.teams].find((x) => x.name === name)
  assert.ok(e, `${name} missing`)
  return e.points.at(-1)
}

test('official totals, including dropped scores and half points', () => {
  assert.equal(total(board(1980), 'Alan Jones'), 67)
  const y1988 = board(1988)
  assert.equal(total(y1988, 'Ayrton Senna'), 90)
  assert.equal(total(y1988, 'Alain Prost'), 87)
  assert.equal(total(board(1984), 'Niki Lauda'), 72)
  assert.equal(total(board(2021), 'Max Verstappen'), 395.5)
  assert.equal(total(board(2021), 'Lewis Hamilton'), 387.5)
  assert.equal(total(board(2023), 'Max Verstappen'), 575)
})

test('official totals before 1980', () => {
  // Fastest-lap points, shared cars and best-N results (formula1.com).
  assert.equal(total(board(1950), 'Nino Farina'), 30)
  assert.equal(total(board(1955), 'Nino Farina'), 10.33)
  assert.equal(total(board(1956), 'Juan Manuel Fangio'), 30)
  assert.equal(total(board(1964), 'John Surtees'), 40)
  assert.equal(total(board(1964), 'Graham Hill'), 39)
  assert.equal(total(board(1976), 'James Hunt'), 69)
  assert.equal(total(board(1979), 'Jody Scheckter'), 51)
})

test('constructors: none before 1958, then best car only, without Indianapolis', () => {
  assert.equal(board(1957).teams.length, 0)
  const y1958 = board(1958)
  assert.equal(total(y1958, 'Vanwall'), 48)
  assert.ok(!y1958.teams.some((t) => t.name === 'Epperly'))
  assert.equal(total(board(1961), 'Ferrari'), 40)
})

test('shared cars: one win each, and the partner keeps the car', () => {
  assert.deepEqual(board(1951).winners.get(4)?.sort(), ['FAGIOLI', 'FANGIO'])
  const alone = board(1951, { removeDrivers: ['FAGIOLI'] })
  const fangio = alone.drivers.find((d) => d.id === 'FANGIO')!
  assert.equal(fangio.gains[3], 9)
  // Everyone behind the shared car stays where they were.
  assert.deepEqual(alone.drivers.find((d) => d.id === 'ASCARI')!.places[3], [2])
})

test('cars that could not score are passed over, retirements never promoted', () => {
  // 1967 Germany: Oliver finished fifth in a Formula 2 car, so sixth paid fifth-place points.
  const b = board(1967, { removeDrivers: ['HULME'] })
  assert.equal(b.drivers.find((d) => d.id === 'BONNIER')!.gains[6], 3)
  assert.equal(b.drivers.find((d) => d.id === 'OLIVER')?.gains[6], 0)
  // 1966 Monaco: only four cars were classified.
  const monaco = board(1966, { removeDrivers: ['STEWART'] })
  assert.equal(monaco.drivers.filter((d) => d.gains[0] > 0).length, 3)
})

test('disqualified entries stay listed', () => {
  assert.ok(board(1997).drivers.find((d) => d.name === 'Michael Schumacher')?.disqualified)
  assert.ok(board(2007).teams.find((t) => t.name === 'McLaren')?.disqualified)
})

test('2021 sprints rescore on the 3-2-1 table', () => {
  const b = board(2021, { removeDrivers: ['HAM'] })
  const sprint = b.stages.findIndex((s) => s.id === '10S')
  const gained = b.drivers.map((d) => d.points[sprint] - d.points[sprint - 1]).filter(Boolean)
  assert.deepEqual(gained.sort(), [1, 2, 3])
})

test('fastest-lap points survive a removal but not a swap to an older system', () => {
  const official = board(2019)
  const removed = board(2019, { removeDrivers: ['KUB'] })
  // Kubica scored once (10th in Germany), so nobody ahead of him changes.
  assert.equal(total(removed, 'Max Verstappen'), total(official, 'Max Verstappen'))
  assert.equal(
    total(board(2019, { pointsFrom: 2018 }), 'Lewis Hamilton'),
    total(official, 'Lewis Hamilton')! - 6,
  )
})

test('a pit-lane starter never inherits pole', () => {
  const b = board(2023, { removeDrivers: ['VER'] })
  assert.equal(b.drivers.find((d) => d.name === 'Kevin Magnussen')?.poles, 0)
})

test('removing a driver leaves races they missed untouched', () => {
  const official = board(1983)
  const removed = board(1983, { removeDrivers: ['GHINZANI'] })
  assert.equal(total(removed, 'Alain Prost'), total(official, 'Alain Prost'))
})

test('reversed hands the win to the last classified car', () => {
  const b = board(2026, { reversed: true })
  assert.equal(b.winners.size, 23)
  assert.notEqual(b.drivers[0].name, board(2026).drivers[0].name)
})

test('re-entering the same rules reproduces every official season', () => {
  // Removing nobody but forcing a rescore must give back the published points.
  for (const year of Object.keys(index.seasons).map(Number)) {
    if (year >= 1980) continue
    const file = load(`season/${year}.json`)
    const spare = { ...file, drivers: [...file.drivers, ['NOBODY', 'Nobody', null]] }
    spare.sessions = file.sessions.map((s: { x: unknown[] }) => ({
      ...s,
      x: [...s.x, [file.drivers.length, 0, 0, 99, 0, 1, 0]],
    }))
    const again = computeBoard(spare, index, { removeDrivers: ['NOBODY'] })
    const points = (b: Board) => Object.fromEntries(b.drivers.map((d) => [d.id, d.points.at(-1)]))
    assert.deepEqual(points(again), points(board(year)), String(year))
  }
})

test('borrowing an identical system changes nothing', () => {
  assert.deepEqual(board(2023, { pointsFrom: 2022 }), board(2023))
})

test('a range of races totals only what was scored inside it', () => {
  const season = board(2021)
  const last = season.stages.length - 1
  const ver = (entities: typeof season.drivers) => entities.find((e) => e.id === 'VER')!
  const all = ver(season.drivers)
  const part = ver(between(season.drivers, 3, 7))
  assert.equal(part.points[2], 0)
  assert.equal(part.points[7], round2(all.points[7] - all.points[2]))
  assert.equal(part.points[last], part.points[7])
  assert.equal(ver(between(season.drivers, 0, last)).points[last], all.points[last])
  assert.equal(valueAt([10, 20], 0.5), 15)
  assert.equal(valueAt([10, 20], -0.5), 5)
})
