import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Crumbs } from '../components/ui'
import { plural } from '../lib/format'
import { decadeOf, fullLabel, tally, type Podigami, type Race } from './model'
import { PodiumRow } from './parts'

const ROOT = '/podigami/decades'

export function DecadesView({ data, decade, year }: { data: Podigami; decade?: string; year?: string }) {
  const inDecade = decade ? data.races.filter((r) => decadeOf(r.year) === decade) : []
  const inYear = year ? inDecade.filter((r) => String(r.year) === year) : []

  if (year && inYear.length) {
    const years = [...new Set(data.races.map((r) => r.year))]
    const y = Number(year)
    const jump = (to: number) =>
      years.includes(to) && (
        <Link className="btn" to={`${ROOT}/${decadeOf(to)}/${to}`}>
          {to < y ? `‹ ${to}` : `${to} ›`}
        </Link>
      )
    return (
      <>
        <Crumbs
          trail={[
            { label: 'All decades', to: ROOT },
            { label: decade!, to: `${ROOT}/${decade}` },
            { label: year },
          ]}
        />
        <Summary title={year} races={inYear} />
        <div className="split">
          <section>
            <h2>Every podium</h2>
            {inYear.map((r) => (
              <PodiumRow key={r.key} race={r} />
            ))}
          </section>
          <Who races={inYear} from={year} />
        </div>
        <div className="pager">
          {jump(y - 1)}
          {jump(y + 1)}
        </div>
      </>
    )
  }

  if (decade && inDecade.length) {
    const years = [...new Set(inDecade.map((r) => r.year))]
    const firsts = inDecade.filter((r) => r.firsts.length)
    return (
      <>
        <Crumbs trail={[{ label: 'All decades', to: ROOT }, { label: decade }]} />
        <Summary title={`The ${decade}`} races={inDecade} />
        <Columns
          unit="year"
          groups={years.map((y) => ({
            label: String(y),
            to: `${ROOT}/${decade}/${y}`,
            races: inDecade.filter((r) => r.year === y),
          }))}
        />
        <div className="split">
          <section>
            <h2>Latest podigamis of the decade</h2>
            {firsts
              .slice(-5)
              .reverse()
              .map((r) => (
                <PodiumRow key={r.key} race={r} />
              ))}
            <p className="dim">Pick a year above to see all of its podiums.</p>
          </section>
          <Who races={inDecade} from={decade} />
        </div>
      </>
    )
  }

  const decades = [...new Set(data.races.map((r) => decadeOf(r.year)))]
  return (
    <>
      <Summary title="Every decade" races={data.races} />
      <Columns
        unit="decade"
        groups={decades.map((d) => ({
          label: d,
          to: `${ROOT}/${d}`,
          races: data.races.filter((r) => decadeOf(r.year) === d),
        }))}
      />
      <Who races={data.races} from="all" />
    </>
  )
}

const countFirsts = (races: Race[]) => races.reduce((n, r) => n + r.firsts.length, 0)

function Summary({ title, races }: { title: string; races: Race[] }) {
  const fresh = races.filter((r) => r.firsts.length).length
  return (
    <header className="summary">
      <h2>{title}</h2>
      <p>
        <b>{plural(countFirsts(races), 'podigami', 'podigamis')}</b> in {races.length.toLocaleString('en')} races.{' '}
        {Math.round((fresh / races.length) * 100)}% of podiums had a trio never seen before.
      </p>
    </header>
  )
}

function Columns({
  groups,
  unit,
}: {
  groups: { label: string; to: string; races: Race[] }[]
  unit: string
}) {
  const max = Math.max(...groups.map((g) => g.races.length))
  return (
    <figure className="columns">
      <ol>
        {groups.map((g) => {
          const fresh = g.races.filter((r) => r.firsts.length).length
          return (
            <li key={g.label}>
              <Link
                to={g.to}
                aria-label={`${g.label}: ${plural(countFirsts(g.races), 'podigami', 'podigamis')} in ${plural(g.races.length, 'race')}`}
              >
                <span className="stack">
                  <b>{countFirsts(g.races)}</b>
                  <span
                    className="column"
                    style={{ '--all': g.races.length / max, '--fresh': fresh / g.races.length } as CSSProperties}
                  />
                </span>
                <span className="label">{g.label}</span>
              </Link>
            </li>
          )
        })}
      </ol>
      <figcaption>
        Bar height is races held. The purple part had a first-time trio; the number is how many new
        trios. Select a {unit} to look inside.
      </figcaption>
    </figure>
  )
}

function Who({ races, from }: { races: Race[]; from: string }) {
  const rows = tally(races).slice(0, 12)
  return (
    <section className="who-list">
      <h2>Who made them</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Driver</th>
            <th scope="col">Podigamis</th>
            <th scope="col">Podiums</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.driver.id}>
              <th scope="row">
                <Link to={`/podigami?driver=${t.driver.id}&from=${from}`}>{fullLabel(t.driver)}</Link>
              </th>
              <td>{t.firsts}</td>
              <td>{t.podiums}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
