import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildPodigami, partnersOf, trioKey } from './model.ts'

const file = JSON.parse(readFileSync(new URL('../../public/data/podiums.json', import.meta.url), 'utf8'))
const data = buildPodigami(file)
const race = (key: string) => data.races.find((r) => r.key === key)!

test('every race and trio since 1950', () => {
  assert.equal(data.races[0].year, 1950)
  assert.ok(data.races.length >= 1172)
  assert.ok(data.trios.size >= 757)
  const firsts = data.races.reduce((n, r) => n + r.firsts.length, 0)
  assert.equal(firsts, data.trios.size)
})

test('1955 Argentina: shared cars make six trios from five drivers', () => {
  const r = race('1955-1')
  assert.ok(r.shared)
  assert.equal(r.trios.length, 6)
  assert.equal(new Set(r.podium.map((p) => p.driver)).size, 5)
})

test('1983 Brazil: second place vacant, no trio', () => {
  const r = race('1983-1')
  assert.deepEqual(r.podium.map((p) => [p.place, p.driver.name]), [[1, 'Nelson Piquet'], [3, 'Niki Lauda']])
  assert.equal(r.trios.length, 0)
  assert.match(r.note!, /Rosberg/)
})

test('most repeated trio', () => {
  const trio = data.trios.get(trioKey(['lewis-hamilton', 'max-verstappen', 'valtteri-bottas']))!
  assert.equal(trio.races.length, 20)
})

test('only 1950s podiums are shared, and driver spellings are merged', () => {
  assert.ok(data.races.filter((r) => r.shared).every((r) => r.year <= 1960))
  assert.equal([...data.drivers.values()].filter((d) => /Antonelli/.test(d.name)).length, 1)
  assert.equal(partnersOf(data, data.drivers.get('lewis-hamilton')!).length, 30)
})
