import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { between, ranksAt, type Board, type Entity, type SeasonFile } from '../engine/scoring'
import { listParam, useUrlState } from '../lib/url'
import { useIsPhone, useMedia } from '../lib/useMedia'
import { SeasonChart, type ChartMetric } from './SeasonChart'
import { Tower } from './Tower'
import { Bar, Segmented } from './ui'

/** Playback time per race. */
const PACE = 600

const STATS = [
  ['wins', 'Wins'],
  ['poles', 'Poles'],
  ['podiums', 'Podiums'],
  ['dnfs', 'DNFs'],
] as const

/** Tower, chart, scrubber and season stats for one set of standings. */
export function SeasonBoard({
  board,
  file,
  official,
  hidePoles = false,
}: {
  board: Board
  file: SeasonFile
  /** The real season, when `board` is an alternate one. */
  official?: Board
  hidePoles?: boolean
}) {
  const [params, setUrl] = useUrlState()
  const phone = useIsPhone()
  const calm = useMedia('(prefers-reduced-motion: reduce)')
  const type = params.get('type') === 'teams' && board.teams.length ? 'teams' : 'drivers'
  const metric: ChartMetric = params.get('chart') === 'place' ? 'place' : 'points'
  const entities = board[type]
  const last = board.stages.length - 1

  /** Part of the season being totalled on its own, e.g. ?races=4-9. */
  const [range, setRange] = useState<[number, number] | null>(() => {
    const [from, to] = (params.get('races') ?? '')
      .split('-')
      .map((id) => board.stages.findIndex((s) => s.id === id))
    return from >= 0 && to > from ? [from, to] : null
  })
  const [head, setHead] = useState(range ? range[1] : last)
  const headRef = useRef(head)
  const stage = Math.max(0, Math.ceil(head))
  /** Stage playback is heading for; pausing aims for the next race rather than stopping between two. */
  const [target, setTarget] = useState<number | null>(null)
  const playing = target === last

  useEffect(() => {
    if (target === null) return
    let at = headRef.current
    let before = performance.now()
    let frame = requestAnimationFrame(function tick(time) {
      // Cap the step so returning to a hidden tab doesn't skip ahead.
      at = Math.min(target, at + Math.max(0, Math.min(100, time - before)) / (calm ? 1000 : PACE))
      before = time
      const shown = calm ? Math.floor(at) : at
      headRef.current = shown
      setHead(shown)
      if (at >= target) setTarget(null)
      else frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, calm])

  const pickedIds = listParam(params, 'highlight').filter((id) => entities.some((e) => e.id === id))
  const picked = pickedIds.length > 0
  const pickedKey = pickedIds.join()
  // Early seasons had up to a hundred entrants, too many to color at once.
  const featured = phone ? 5 : entities.length > 45 ? 10 : undefined
  const lit = useMemo(
    () =>
      new Set(
        pickedKey ? pickedKey.split(',') : entities.slice(0, featured).map((e) => e.id),
      ),
    [pickedKey, entities, featured],
  )
  const toggle = (id: string) => {
    const next = pickedIds.includes(id) ? pickedIds.filter((p) => p !== id) : [...pickedIds, id]
    setUrl({ highlight: next.join() })
  }

  const baseline = useMemo(
    () => official && ranksAt(official[type], official.stages.length - 1),
    [official, type],
  )
  const from = range?.[0]
  const to = range?.[1]
  const tallied = useMemo(
    () => (from === undefined || to === undefined ? entities : between(entities, from, to)),
    [entities, from, to],
  )
  const atEnd = head === last && !range
  const now = board.stages[stage]
  if (!now)
    return <p className="notice">Nobody is left to race. Put a driver or team back in.</p>

  const show = (i: number) => {
    setTarget(null)
    headRef.current = i
    setHead(i)
  }
  const pick = (i: number) => {
    show(i)
    setRange(null)
    if (params.has('races')) setUrl({ races: null })
  }
  const total = (next: [number, number], done: boolean) => {
    show(next[1])
    setRange(next)
    if (done) setUrl({ races: next.map((i) => board.stages[i].id).join('-') })
  }
  const play = () => {
    if (playing) return setTarget(stage)
    // Points grow from zero, a step before the first race.
    if (head >= last) show(metric === 'points' ? -1 : 0)
    setTarget(last)
  }
  const first = range && board.stages[range[0]]

  return (
    <>
      <div className="board-controls">
        <Segmented
          label="Championship"
          value={type}
          options={[
            { value: 'drivers', label: 'Drivers' },
            {
              value: 'teams',
              label: 'Constructors',
              disabled: !board.teams.length,
              title: board.teams.length ? undefined : 'From 1958 onward',
            },
          ]}
          onChange={(v) => setUrl({ type: v === 'teams' ? v : null, highlight: null })}
        />
        <Segmented
          label="Chart shows"
          value={metric}
          options={[
            { value: 'points', label: 'Points' },
            { value: 'place', label: 'Position' },
          ]}
          onChange={(v) => setUrl({ chart: v === 'place' ? v : null })}
        />
        {picked && (
          <button type="button" className="btn" onClick={() => setUrl({ highlight: null })}>
            {featured ? `Show top ${featured === 5 ? 'five' : 'ten'}` : 'Show everyone'}
          </button>
        )}
      </div>

      <div className="board">
        <section className="stage" aria-label="Season progress">
          {first ? (
            <div className="scrub ranged">
              <div className="where" aria-live="polite">
                <strong>
                  {first.label} to {now.label}
                </strong>
                <span>
                  {first.round === now.round
                    ? `Round ${now.round}`
                    : `Rounds ${first.round} to ${now.round}`}
                </span>
              </div>
              <button type="button" className="btn" onClick={() => pick(last)}>
                Full season
              </button>
            </div>
          ) : (
            <div className="scrub">
              <button
                type="button"
                className="play"
                onClick={play}
                aria-label={playing ? 'Pause' : 'Play the season'}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={playing ? 'M7 5h4v14H7zM14 5h4v14h-4z' : 'M7 4l13 8-13 8z'} />
                </svg>
              </button>
              <div className="where">
                <strong>{now.label}</strong>
                <span>
                  Round {now.round} of {file.rounds.length}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={last}
                step={target === null ? 1 : 'any'}
                value={Math.max(0, head)}
                aria-label="Round"
                aria-valuetext={now.label}
                onChange={(e) => pick(Math.round(Number(e.target.value)))}
              />
            </div>
          )}
          <SeasonChart
            stages={board.stages}
            entities={entities}
            lit={lit}
            head={head}
            range={range}
            metric={metric}
            height={phone ? 270 : 560}
            onPick={pick}
            onRange={total}
          />
          {board.notes.length > 0 && (
            <ul className="notes">
              {board.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </section>
        <section className="standing" aria-label="Standings">
          <Tower
            entities={tallied}
            head={head}
            arrows={!range}
            lit={lit}
            picked={picked}
            baseline={atEnd ? baseline : undefined}
            onToggle={toggle}
          />
          <p className="hint">
            {first
              ? `Only points scored from ${first.label} to ${now.label}${
                  entities.some((e) => e.dropped.length) ? ', including results later dropped' : ''
                }. `
              : baseline && atEnd
                ? 'Arrows compare with the real result. '
                : 'Arrows compare with the previous round. '}
            Select a row to follow it on the chart.
          </p>
        </section>
      </div>

      <section className="leaders" aria-label="Season leaders">
        {STATS.filter(([key]) => !(hidePoles && key === 'poles')).map(([key, label]) => (
          <Leaders key={key} label={label} stat={key} entities={entities} />
        ))}
      </section>

      <Winners board={board} file={file} official={official} />
    </>
  )
}

// Memoized: these don't change while the season plays.
const Leaders = memo(function Leaders({
  label,
  stat,
  entities,
}: {
  label: string
  stat: 'wins' | 'poles' | 'podiums' | 'dnfs'
  entities: Entity[]
}) {
  const top = entities
    .filter((e) => e[stat] > 0)
    .sort((a, b) => b[stat] - a[stat])
    .slice(0, 5)
  const max = top[0]?.[stat] ?? 1
  return (
    <div>
      <h2>{label}</h2>
      <ol>
        {top.map((e) => (
          <li key={e.id}>
            <Bar color={e.color} />
            <span>{e.name}</span>
            <b>{e[stat]}</b>
            <meter min={0} max={max} value={e[stat]} aria-hidden />
          </li>
        ))}
        {top.length === 0 && <li className="dim">None this season</li>}
      </ol>
    </div>
  )
})

const Winners = memo(function Winners({ board, file, official }: { board: Board; file: SeasonFile; official?: Board }) {
  const byId = new Map([...(official?.drivers ?? []), ...board.drivers].map((d) => [d.id, d]))
  const names = (ids: string[] | undefined) => ids?.map((id) => byId.get(id)!.name).join(' and ')
  const changed = official
    ? file.rounds.filter((r) => names(official.winners.get(r.r)) !== names(board.winners.get(r.r))).length
    : 0
  return (
    <section className="winners">
      <h2>Race winners</h2>
      <p className="dim">
        {official
          ? `${changed} of ${file.rounds.length} races have a different winner.`
          : 'Each race opens its full result on formula1.com.'}
      </p>
      <ol>
        {file.rounds.map((r) => {
          const ids = board.winners.get(r.r)
          const winner = byId.get(ids?.[0] ?? '')
          const real = names(official?.winners.get(r.r))
          const swapped = real && real !== names(ids)
          const body = (
            <>
              <span className="r">{r.r}</span>
              <span className="race">{r.short}</span>
              <span className="won">
                {winner && <Bar color={winner.color} />}
                {names(ids) ?? 'No winner'}
                {swapped && <s>{real}</s>}
              </span>
              {r.url && <span className="out" aria-hidden>↗</span>}
            </>
          )
          return (
            <li key={r.r} className={swapped ? 'swapped' : undefined}>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer">
                  {body}
                </a>
              ) : (
                <div>{body}</div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
})
