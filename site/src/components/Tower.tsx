import { useMemo, type CSSProperties } from 'react'
import { ranksAt, sortAt, valueAt, type Entity } from '../engine/scoring'
import { legible, points } from '../lib/format'

/** Broadcast-style timing tower. Rows slide to their new place as `head` moves. */
export function Tower({
  entities,
  head,
  arrows,
  lit,
  picked,
  baseline,
  onToggle,
}: {
  entities: Entity[]
  /** Stage being shown; fractional while the season plays. */
  head: number
  /** Show places gained and lost. */
  arrows: boolean
  lit: Set<string>
  /** True when `lit` is the reader's own selection. */
  picked: boolean
  /** Real-world places to compare against (What If). Otherwise compares with the last round. */
  baseline?: Map<string, number>
  onToggle: (id: string) => void
}) {
  const moving = !Number.isInteger(head)
  const settled = Math.max(0, Math.floor(head))
  const total = (e: Entity) => {
    const value = valueAt(e.points, head)
    return moving ? Math.round(value) : value
  }
  // Ties fall back to countback, which only changes when a race is completed.
  const countback = useMemo(
    () => new Map(sortAt(entities, settled).map((e, i) => [e, i])),
    [entities, settled],
  )
  const order = entities
    .map((e) => ({ e, value: valueAt(e.points, head) }))
    .sort((a, b) => b.value - a.value || countback.get(a.e)! - countback.get(b.e)!)
    .map((x) => x.e)
  const ranks = new Map(order.filter((e) => !e.disqualified).map((e, i) => [e.id, i + 1]))
  const previous = Math.ceil(head) - 1
  const before = useMemo(
    () => (!arrows ? undefined : (baseline ?? (previous >= 0 ? ranksAt(entities, previous) : undefined))),
    [arrows, baseline, entities, previous],
  )
  const slot = new Map(order.map((e, i) => [e.id, i]))
  const first = order.find((e) => !e.disqualified)
  const leader = first ? total(first) : 0

  return (
    <ol className="tower" style={{ '--rows': entities.length } as CSSProperties}>
      {/* Fixed DOM order keeps the slide smooth; `order` drives position only. */}
      {entities.map((e) => {
        const place = ranks.get(e.id)
        const prev = before?.get(e.id)
        const shift = place && prev ? prev - place : 0
        const own = total(e)
        return (
          <li
            key={e.id}
            aria-posinset={slot.get(e.id)! + 1}
            aria-setsize={entities.length}
            style={{ '--slot': slot.get(e.id), '--team': legible(e.color) } as CSSProperties}
          >
            <button
              type="button"
              className={lit.has(e.id) ? 'lit' : undefined}
              aria-pressed={picked && lit.has(e.id)}
              onClick={() => onToggle(e.id)}
            >
              <span className="pos">{e.disqualified ? 'DQ' : place}</span>
              <span className="who">
                {e.code && <b>{e.code}</b>}
                <span className={e.code ? 'full' : 'team'}>{e.name}</span>
              </span>
              <span className="gap">{place && own < leader ? `−${points(leader - own)}` : ''}</span>
              <span className="pts">{points(own)}</span>
              <span
                className={shift > 0 ? 'shift up' : shift < 0 ? 'shift down' : 'shift'}
                title={baseline ? 'Compared with the real result' : 'Compared with the previous round'}
              >
                {shift ? `${shift > 0 ? '▲' : '▼'}${Math.abs(shift)}` : !arrows || (baseline && !prev) ? '' : '·'}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
