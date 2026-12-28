import { useMemo } from 'react'
import { SeasonBoard } from '../components/SeasonBoard'
import { SeasonStepper, Segmented, ShareButton } from '../components/ui'
import { computeBoard, type Scenario } from '../engine/scoring'
import { useIndex, useSeason } from '../lib/data'
import { useUrlState } from '../lib/url'

type View = 'official' | 'f15' | 'reversed'

const BLURB: Record<View, string> = {
  official: 'Every round of the championship. Press play or drag the chart to watch it unfold.',
  f15: 'The midfield’s own championship: the four big teams are gone and every race is rescored.',
  reversed: 'Finish last, win the race. Retirements score nothing.',
}

export function StandingsPage() {
  const [params, setUrl] = useUrlState()
  const index = useIndex()
  const years = useMemo(() => Object.keys(index.seasons).map(Number).sort((a, b) => b - a), [index])

  const asked = params.get('view')
  let view: View = asked === 'f15' || asked === 'reversed' ? asked : 'official'
  const wanted = Number(params.get('season'))
  const season = years.includes(wanted) ? wanted : index.current
  if (view === 'f15' && season < index.f15.start) view = 'official'

  const file = useSeason(season)
  const board = useMemo(() => {
    const scenario: Scenario =
      view === 'f15' ? { removeTeams: index.f15.teams } : { reversed: view === 'reversed' }
    const result = computeBoard(file, index, scenario)
    if (view === 'f15') result.notes.push(...file.f15Notes)
    return result
  }, [file, index, view])

  return (
    <div className="page">
      <header className="masthead">
        <SeasonStepper
          season={season}
          seasons={view === 'f15' ? years.filter((y) => y >= index.f15.start) : years}
          onChange={(y) => setUrl({ season: y === index.current ? null : y, highlight: null })}
        />
        <div className="masthead-text">
          <h1>
            {{ official: 'Championship', f15: 'Formula 1.5', reversed: 'Reversed championship' }[view]}
          </h1>
          <p>{BLURB[view]}</p>
        </div>
        <div className="masthead-actions">
          <Segmented
            label="Standings"
            value={view}
            options={[
              { value: 'official', label: 'Official' },
              {
                value: 'f15',
                label: 'Formula 1.5',
                disabled: season < index.f15.start,
                title: season < index.f15.start ? `From ${index.f15.start} onward` : undefined,
              },
              { value: 'reversed', label: 'Reversed' },
            ]}
            onChange={(v) => setUrl({ view: v === 'official' ? null : v, highlight: null })}
          />
          <ShareButton title={`F1 ${season} standings`} />
        </div>
      </header>
      <SeasonBoard key={`${season}-${view}`} board={board} file={file} hidePoles={view === 'reversed'} />
    </div>
  )
}
