import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SeasonBoard } from '../components/SeasonBoard'
import { Bar, Menu, Picker, ShareButton, type Choice } from '../components/ui'
import { computeBoard, sameScoring } from '../engine/scoring'
import { useIndex, useSeason } from '../lib/data'
import { championLine, points, yearGrid } from '../lib/format'
import { listParam, useUrlState } from '../lib/url'

const PRESETS = [
  { label: '2026 without Mercedes', to: '?season=2026&noTeams=Mercedes' },
  { label: '2021 on 2007 points', to: '?season=2021&points=2007' },
  { label: '2023 without Verstappen', to: '?season=2023&noDrivers=VER' },
]

export function WhatIfPage() {
  const [params, setUrl] = useUrlState()
  const [picking, setPicking] = useState(false)
  const index = useIndex()
  const years = Object.keys(index.seasons).map(Number).sort((a, b) => b - a)

  // An untouched page opens on a worked example rather than an empty form.
  const untouched = !['season', 'noTeams', 'noDrivers', 'points', 'reversed'].some((k) => params.has(k))
  const wanted = Number(params.get('season'))
  const season = years.includes(wanted) ? wanted : index.current
  const file = useSeason(season)

  const teamNames = file.teams.map((t) => t[0])
  const outTeams = (untouched ? ['Mercedes'] : listParam(params, 'noTeams')).filter((t) =>
    teamNames.includes(t),
  )
  const outDrivers = listParam(params, 'noDrivers').filter((c) => file.drivers.some((d) => d[0] === c))
  const askedPoints = Number(params.get('points'))
  const pointsFrom = years.includes(askedPoints) && askedPoints !== season ? askedPoints : season
  const reversed = params.get('reversed') === '1'

  const key = JSON.stringify([outTeams, outDrivers, pointsFrom, reversed])
  const { official, board } = useMemo(() => {
    const [removeTeams, removeDrivers, from, flip] = JSON.parse(key)
    return {
      official: computeBoard(file, index),
      board: computeBoard(file, index, { removeTeams, removeDrivers, pointsFrom: from, reversed: flip }),
    }
  }, [file, index, key])

  /** Any edit writes the whole scenario, so the example becomes a real, shareable link. */
  const edit = (patch: Partial<Record<'season' | 'noTeams' | 'noDrivers' | 'points' | 'reversed' | 'races', string | number | null>>) =>
    setUrl({
      season,
      noTeams: outTeams.join(),
      noDrivers: outDrivers.join(),
      points: pointsFrom === season ? null : pointsFrom,
      reversed: reversed ? 1 : null,
      highlight: null,
      ...patch,
    })

  const choices: Choice[] = [
    ...official.teams.map((t) => ({ id: `t:${t.id}`, label: t.name, color: t.color, group: 'Teams' })),
    // Teams that were never in the Constructors' Championship.
    ...file.teams
      .filter(([name]) => name && !official.teams.some((t) => t.id === name))
      .map(([name, color]) => ({ id: `t:${name}`, label: name, color, group: 'Teams' })),
    ...official.drivers.map((d) => ({
      id: `d:${d.id}`,
      label: `${d.name} (${d.code})`,
      detail: d.team,
      color: d.color,
      group: 'Drivers',
    })),
  ]
  const removed = [...outTeams.map((t) => `t:${t}`), ...outDrivers.map((d) => `d:${d}`)]
  const toggle = (id: string) => {
    const value = id.slice(2)
    const flip = (list: string[]) =>
      (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]).join()
    edit(id.startsWith('t:') ? { noTeams: flip(outTeams) } : { noDrivers: flip(outDrivers) })
  }

  const champion = (b: typeof board) => b.drivers.find((d) => !d.disqualified)
  const now = champion(board)
  const real = champion(official)
  const team = board.teams.find((t) => !t.disqualified)
  const realTeam = official.teams.find((t) => !t.disqualified)
  const nothingChanged = !removed.length && !reversed && sameScoring(index.seasons[season], index.seasons[pointsFrom])
  const runnerUp = board.drivers.filter((d) => !d.disqualified)[1]
  const margin = now && runnerUp ? now.points.at(-1)! - runnerUp.points.at(-1)! : 0

  return (
    <div className="page">
      <header className="ask">
        <div className="ask-top">
          <h1>What if…</h1>
          <ShareButton title={`What if: F1 ${season}`} />
        </div>
        <div className="sentence">
          {removed.map((id) => {
            const c = choices.find((x) => x.id === id)
            return (
              <button key={id} type="button" className="chip" onClick={() => toggle(id)} aria-label={`Put ${c?.label} back in`}>
                {c?.color && <Bar color={c.color} />}
                {c?.label ?? id.slice(2)}
                <span aria-hidden>×</span>
              </button>
            )
          })}
          <button type="button" className="chip add" onClick={() => setPicking(true)}>
            {removed.length ? '+ add' : 'a driver or team'}
          </button>{' '}
          didn’t race in{' '}
          <span className="keep">
            <Menu
              label="Season"
              columns={10}
              value={season}
              options={yearGrid(years)}
              onChange={(y) => edit({ season: y, noTeams: null, noDrivers: null, points: null, races: null })}
            />
            ?
          </span>
        </div>
        <div className="terms">
          Scored with{' '}
          <Menu
            label="Points system"
            value={pointsFrom}
            options={years.map((y) => ({
              value: y,
              label: y === season ? 'its own points' : `${y} points`,
              detail: `${index.seasons[y].race.slice(0, 3).join('-')}…`,
            }))}
            onChange={(y) => edit({ points: y === season ? null : y })}
          />
          , results in{' '}
          <Menu
            label="Finishing order"
            value={reversed ? 'reverse' : 'normal'}
            options={[
              { value: 'normal', label: 'normal order' },
              { value: 'reverse', label: 'reverse order' },
            ]}
            onChange={(v) => edit({ reversed: v === 'reverse' ? 1 : null })}
          />
        </div>
        <h2 className="try">Try these</h2>
        <div className="presets">
          {PRESETS.map((p) => (
            <Link key={p.to} to={p.to} className="btn" preventScrollReset>
              {p.label}
            </Link>
          ))}
        </div>
      </header>

      <section className="verdict" aria-live="polite">
        {nothingChanged ? (
          <p>
            That’s how {season} really went: <b>{championLine(real)}</b>. Remove someone or change the
            points to see a different season.
          </p>
        ) : (
          <>
            {now?.image && <img src={now.image} alt="" width={96} height={96} />}
            <h2>
              {now && <Bar color={now.color} />}
              {now?.id === real?.id ? `${now?.name} is still champion` : `${now?.name ?? 'Nobody'} is champion`}
            </h2>
            <p>
              {now && `${points(now.points.at(-1)!)} points, ${points(margin)} clear of ${runnerUp?.name ?? 'nobody'}. `}
              {now?.id !== real?.id && `In reality it was ${championLine(real)}. `}
              {team &&
                (team.id === realTeam?.id
                  ? `${team.name} still take the constructors’ title.`
                  : `The constructors’ title goes to ${team.name}, not ${realTeam?.name}.`)}
            </p>
          </>
        )}
      </section>

      <SeasonBoard key={season + key} board={board} file={file} official={official} hidePoles={reversed} />

      {picking && (
        <Picker
          title={`Who didn’t race in ${season}?`}
          placeholder="Search drivers and teams"
          choices={choices}
          selected={removed}
          onPick={toggle}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}
