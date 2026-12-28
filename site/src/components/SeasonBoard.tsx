import { useEffect, useMemo, useState } from 'react'
import { ranksAt, type Board, type Entity, type SeasonFile } from '../engine/scoring'
import { listParam, useUrlState } from '../lib/url'
import { useIsPhone, useMedia } from '../lib/useMedia'
import { SeasonChart, type ChartMetric } from './SeasonChart'
import { Tower } from './Tower'
import { Bar, Segmented } from './ui'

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
  const type = params.get('type') === 'teams' ? 'teams' : 'drivers'
  const metric: ChartMetric = params.get('chart') === 'place' ? 'place' : 'points'
  const entities = board[type]
  const last = board.stages.length - 1

  const [rawStage, setStage] = useState<number | null>(null)
  const stage = Math.min(rawStage ?? last, last)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    if (stage >= last) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => setStage(stage + 1), calm ? 900 : 520)
    return () => clearTimeout(timer)
  }, [playing, stage, last, calm])

  const pickedIds = listParam(params, 'highlight').filter((id) => entities.some((e) => e.id === id))
  const picked = pickedIds.length > 0
  const pickedKey = pickedIds.join()
  const lit = useMemo(
    () =>
      new Set(
        pickedKey ? pickedKey.split(',') : entities.slice(0, phone ? 5 : undefined).map((e) => e.id),
      ),
    [pickedKey, entities, phone],
  )
  const toggle = (id: string) => {
    const next = pickedIds.includes(id) ? pickedIds.filter((p) => p !== id) : [...pickedIds, id]
    setUrl({ highlight: next.join() })
  }

  const baseline = useMemo(
    () => official && ranksAt(official[type], official.stages.length - 1),
    [official, type],
  )
  const now = board.stages[stage]
  if (!now)
    return <p className="notice">Nobody is left to race. Put a driver or team back in.</p>

  const scrub = (i: number) => {
    setPlaying(false)
    setStage(i)
  }
  const play = () => {
    if (playing) return setPlaying(false)
    if (stage >= last) setStage(0)
    setPlaying(true)
  }

  return (
    <>
      <div className="board-controls">
        <Segmented
          label="Championship"
          value={type}
          options={[
            { value: 'drivers', label: 'Drivers' },
            { value: 'teams', label: 'Constructors' },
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
            {phone ? 'Show top five' : 'Show everyone'}
          </button>
        )}
      </div>

      <div className="board">
        <section className="stage" aria-label="Season progress">
          <div className="scrub">
            <button type="button" className="play" onClick={play} aria-label={playing ? 'Pause' : 'Play the season'}>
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
              value={stage}
              aria-label="Round"
              aria-valuetext={now.label}
              onChange={(e) => scrub(Number(e.target.value))}
            />
          </div>
          <SeasonChart
            stages={board.stages}
            entities={entities}
            lit={lit}
            stage={stage}
            metric={metric}
            height={phone ? 270 : 560}
            onStage={scrub}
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
            entities={entities}
            stage={stage}
            lit={lit}
            picked={picked}
            baseline={stage === last ? baseline : undefined}
            onToggle={toggle}
          />
          <p className="hint">
            {baseline && stage === last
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

function Leaders({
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
}

function Winners({ board, file, official }: { board: Board; file: SeasonFile; official?: Board }) {
  const byId = new Map([...(official?.drivers ?? []), ...board.drivers].map((d) => [d.id, d]))
  const changed = official
    ? file.rounds.filter((r) => official.winners.get(r.r) !== board.winners.get(r.r)).length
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
          const winner = byId.get(board.winners.get(r.r) ?? '')
          const real = official && byId.get(official.winners.get(r.r) ?? '')
          const swapped = real && real.id !== winner?.id
          const body = (
            <>
              <span className="r">{r.r}</span>
              <span className="race">{r.short}</span>
              <span className="won">
                {winner && <Bar color={winner.color} />}
                {winner?.name ?? 'No winner'}
                {swapped && <s>{real.name}</s>}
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
}
