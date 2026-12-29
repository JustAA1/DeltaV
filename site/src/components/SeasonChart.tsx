import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ranksAt, valueAt, type Entity, type Stage } from '../engine/scoring'
import { legible, points } from '../lib/format'

export type ChartMetric = 'points' | 'place'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Push labels apart vertically while keeping their order. */
function spread(ys: number[], gap: number, max: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  order.forEach((o, k) => {
    if (k) o.y = Math.max(o.y, order[k - 1].y + gap)
  })
  for (let k = order.length - 1, limit = max; k >= 0; k--, limit -= gap)
    order[k].y = Math.min(order[k].y, limit)
  const out: number[] = []
  for (const o of order) out[o.i] = o.y
  return out
}

export function SeasonChart({
  stages,
  entities,
  lit,
  head,
  range,
  metric,
  height,
  onPick,
  onRange,
}: {
  stages: Stage[]
  entities: Entity[]
  /** Ids drawn in color; the rest fade back. */
  lit: Set<string>
  /** Stage being shown; fractional while the season plays. */
  head: number
  /** First and last stage when only part of the season is being totalled. */
  range: [number, number] | null
  metric: ChartMetric
  height: number
  onPick: (stage: number) => void
  /** Called while dragging, then once more with `done`. */
  onRange: (range: [number, number], done: boolean) => void
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const drag = useRef<{ start: number; range: [number, number] | null } | null>(null)
  const stage = Math.max(0, Math.ceil(head))
  const pad = { top: 14, right: 46, bottom: 24, left: 34 }
  const innerW = Math.max(0, width - pad.left - pad.right)
  const innerH = height - pad.top - pad.bottom
  const n = stages.length

  const listed = useMemo(
    () => (metric === 'place' ? entities.filter((e) => !e.disqualified) : entities),
    [entities, metric],
  )
  const values = useMemo(() => {
    if (metric === 'points') return new Map(listed.map((e) => [e.id, e.points]))
    const ranks = stages.map((_, i) => ranksAt(listed, i))
    return new Map(listed.map((e) => [e.id, ranks.map((r) => r.get(e.id)!)]))
  }, [listed, metric, stages])

  const top = metric === 'place' ? listed.length : Math.max(1, ...listed.flatMap((e) => e.points))
  // Points start at zero before the first round, so the season grows from the corner.
  const lead = metric === 'points' ? 1 : 0
  const x = (i: number) => pad.left + ((i + lead) / Math.max(1, n - 1 + lead)) * innerW
  const y = (v: number) =>
    metric === 'place'
      ? pad.top + ((v - 1) / Math.max(1, top - 1)) * innerH
      : pad.top + (1 - v / top) * innerH
  /** The line up to `upto`, which may fall between two races. */
  const path = (vals: number[], upto: number, from = -lead) => {
    const at = (i: number) => `${x(i).toFixed(1)} ${y(valueAt(vals, i)).toFixed(1)}`
    const pts: string[] = []
    for (let i = from; i <= upto; i++) pts.push(at(i))
    if (!Number.isInteger(upto)) pts.push(at(upto))
    return `M${pts.join('L')}`
  }

  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => top / s <= 6) ?? 200
  const ticks =
    metric === 'place'
      ? Array.from({ length: top }, (_, i) => i + 1).filter((p) => p === 1 || p % 5 === 0)
      : Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)
  const every = Math.ceil(n / Math.max(1, Math.floor(innerW / 30)))

  const drawn = [...listed].sort((a, b) => Number(lit.has(a.id)) - Number(lit.has(b.id)))
  // Lower-scoring teammates share a color, so dash them.
  const second = new Set<string>()
  const teams = new Set<string>()
  for (const e of entities)
    if (e.team) {
      if (teams.has(e.team)) second.add(e.id)
      teams.add(e.team)
    }

  // In a crowded season, tags for everyone on zero would push the leaders' tags off their lines.
  const crowded = metric === 'points' && lit.size > 24
  const labelled = listed
    .filter((e) => lit.has(e.id) && (!crowded || e.points[n - 1] > 0))
    .slice(0, crowded ? 24 : Math.floor(innerH / 13))
  const labelY = spread(
    labelled.map((e) => y(valueAt(values.get(e.id)!, head))),
    13,
    height - pad.bottom,
  )

  const marked = range ? [range[0], range[1]] : [stage]
  const under = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = Math.round(((px - pad.left) / innerW) * (n - 1 + lead)) - lead
    return Math.max(0, Math.min(n - 1, i))
  }
  // Press picks a race; dragging to another race totals everything between them.
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    drag.current = { start: under(e), range: null }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const i = under(e)
    if (e.pointerType === 'mouse') setHover(e.buttons ? null : i)
    const active = drag.current
    if (!active || i === active.start) return
    const next: [number, number] = [Math.min(active.start, i), Math.max(active.start, i)]
    if (active.range?.[0] === next[0] && active.range[1] === next[1]) return
    active.range = next
    onRange(next, false)
  }
  const up = () => {
    const active = drag.current
    drag.current = null
    if (active?.range) onRange(active.range, true)
    else if (active) onPick(active.start)
  }

  const leader = entities.find((e) => lit.has(e.id)) ?? entities[0]
  return (
    <div ref={ref} className="chart" style={{ height }}>
      {width > 0 && n > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${metric === 'points' ? 'Points' : 'Championship position'} by round. After ${stages[stage].label}, ${leader?.name} has ${points(leader?.points[stage] ?? 0)} points.`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            const active = drag.current
            drag.current = null
            if (active?.range) onRange(active.range, true)
          }}
          onPointerLeave={() => setHover(null)}
        >
          {range && (
            <rect
              className="band"
              x={x(range[0])}
              y={pad.top}
              width={x(range[1]) - x(range[0])}
              height={innerH}
            />
          )}
          {ticks.map((t) => (
            <g key={t} className="grid">
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {stages.map(
            (s, i) =>
              (i % every === 0 || marked.includes(i)) &&
              (marked.includes(i) || marked.every((m) => Math.abs(i - m) >= every)) && (
                <text
                  key={s.id}
                  className={marked.includes(i) ? 'round now' : 'round'}
                  x={x(i)}
                  y={height - 6}
                  textAnchor="middle"
                >
                  {s.id}
                </text>
              ),
          )}
          {hover !== null && hover !== stage && (
            <g className="hover">
              <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={height - pad.bottom} />
              <text
                x={x(hover) + (hover > n / 2 ? -7 : 7)}
                y={pad.top + 9}
                textAnchor={hover > n / 2 ? 'end' : 'start'}
              >
                {stages[hover].label}
              </text>
            </g>
          )}
          {range && (
            <line className="cursor" x1={x(range[0])} x2={x(range[0])} y1={pad.top} y2={height - pad.bottom} />
          )}
          <line className="cursor" x1={x(head)} x2={x(head)} y1={pad.top} y2={height - pad.bottom} />
          {drawn.map((e) => {
            const vals = values.get(e.id)!
            const on = lit.has(e.id)
            const dash = second.has(e.id) ? '5 3' : undefined
            const color = legible(e.color)
            return (
              <g key={e.id} fill="none" className={on ? 'line lit' : 'line'}>
                {on && <path d={path(vals, n - 1)} stroke={color} opacity={0.22} />}
                <path
                  d={range ? path(vals, range[1], range[0]) : path(vals, head)}
                  stroke={on ? color : undefined}
                  strokeDasharray={on ? dash : undefined}
                />
                {on &&
                  metric === 'points' &&
                  e.dropped
                    .filter((i) => i <= head && (!range || i >= range[0]))
                    .map((i) => <circle key={i} cx={x(i)} cy={y(vals[i])} r={3} stroke={color} />)}
              </g>
            )
          })}
          {labelled.map((e, k) => (
            <g key={e.id} className="tag" fill={legible(e.color)}>
              <circle cx={x(head)} cy={y(valueAt(values.get(e.id)!, head))} r={3.5} />
              <text x={x(head) + 8} y={labelY[k]} dy="0.32em">
                {e.code ?? e.name.slice(0, 3).toUpperCase()}
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
