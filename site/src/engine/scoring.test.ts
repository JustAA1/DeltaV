import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { computeBoard, type Board, type Scenario } from './scoring.ts'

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

test('borrowing an identical system changes nothing', () => {
  assert.deepEqual(board(2023, { pointsFrom: 2022 }), board(2023))
})
