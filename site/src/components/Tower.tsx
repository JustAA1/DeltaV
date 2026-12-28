import { useMemo, type CSSProperties } from 'react'
import { ranksAt, sortAt, type Entity } from '../engine/scoring'
import { legible, points } from '../lib/format'

/** Broadcast-style timing tower. Rows slide to their new place as `stage` moves. */
export function Tower({
  entities,
  stage,
  lit,
  picked,
  baseline,
  onToggle,
}: {
  entities: Entity[]
  stage: number
  lit: Set<string>
  /** True when `lit` is the reader's own selection. */
  picked: boolean
  /** Real-world places to compare against (What If). Otherwise compares with the last round. */
  baseline?: Map<string, number>
  onToggle: (id: string) => void
}) {
  const order = useMemo(() => sortAt(entities, stage), [entities, stage])
  const ranks = useMemo(() => ranksAt(entities, stage), [entities, stage])
  const before = useMemo(
    () => baseline ?? (stage > 0 ? ranksAt(entities, stage - 1) : undefined),
    [baseline, entities, stage],
  )
  const slot = new Map(order.map((e, i) => [e.id, i]))
  const leader = order.find((e) => !e.disqualified)?.points[stage] ?? 0

  return (
    <ol className="tower" style={{ '--rows': entities.length } as CSSProperties}>
      {/* Fixed DOM order keeps the slide smooth; `order` drives position only. */}
      {entities.map((e) => {
        const place = ranks.get(e.id)
        const prev = before?.get(e.id)
        const shift = place && prev ? prev - place : 0
        const total = e.points[stage] ?? 0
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
              <span className="gap">{place && total < leader ? `−${points(leader - total)}` : ''}</span>
              <span className="pts">{points(total)}</span>
              <span
                className={shift > 0 ? 'shift up' : shift < 0 ? 'shift down' : 'shift'}
                title={baseline ? 'Compared with the real result' : 'Compared with the previous round'}
              >
                {shift ? `${shift > 0 ? '▲' : '▼'}${Math.abs(shift)}` : baseline && !prev ? '' : '·'}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
