import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ranksAt, type Entity, type Stage } from '../engine/scoring'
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
  stage,
  metric,
  height,
  onStage,
}: {
  stages: Stage[]
  entities: Entity[]
  /** Ids drawn in color; the rest fade back. */
  lit: Set<string>
  stage: number
  metric: ChartMetric
  height: number
  onStage: (stage: number) => void
}) {
  const [ref, width] = useWidth()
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
  const path = (vals: number[], upto: number) => {
    const pts = vals.slice(0, upto + 1).map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`)
    if (metric === 'points') pts.unshift(`${x(-1).toFixed(1)} ${y(0).toFixed(1)}`)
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

  const labelled = listed.filter((e) => lit.has(e.id)).slice(0, Math.floor(innerH / 13))
  const labelY = spread(
    labelled.map((e) => y(values.get(e.id)![stage])),
    13,
    height - pad.bottom,
  )

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons) return
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = Math.round(((px - pad.left) / innerW) * (n - 1 + lead)) - lead
    onStage(Math.max(0, Math.min(n - 1, i)))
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
          onPointerMove={move}
          onPointerDown={move}
        >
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
              (i % every === 0 || i === stage) &&
              !(i !== stage && Math.abs(i - stage) < every) && (
                <text
                  key={s.id}
                  className={i === stage ? 'round now' : 'round'}
                  x={x(i)}
                  y={height - 6}
                  textAnchor="middle"
                >
                  {s.id}
                </text>
              ),
          )}
          <line className="cursor" x1={x(stage)} x2={x(stage)} y1={pad.top} y2={height - pad.bottom} />
          {drawn.map((e) => {
            const vals = values.get(e.id)!
            const on = lit.has(e.id)
            const dash = second.has(e.id) ? '5 3' : undefined
            const color = legible(e.color)
            return (
              <g key={e.id} fill="none" className={on ? 'line lit' : 'line'}>
                {on && <path d={path(vals, n - 1)} stroke={color} opacity={0.22} />}
                <path
                  d={path(vals, stage)}
                  stroke={on ? color : undefined}
                  strokeDasharray={on ? dash : undefined}
                />
                {on &&
                  metric === 'points' &&
                  e.dropped
                    .filter((i) => i <= stage)
                    .map((i) => <circle key={i} cx={x(i)} cy={y(vals[i])} r={3} stroke={color} />)}
              </g>
            )
          })}
          {labelled.map((e, k) => (
            <g key={e.id} className="tag" fill={legible(e.color)}>
              <circle cx={x(stage)} cy={y(values.get(e.id)![stage])} r={3.5} />
              <text x={x(stage) + 8} y={labelY[k]} dy="0.32em">
                {e.code ?? e.name.slice(0, 3).toUpperCase()}
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
