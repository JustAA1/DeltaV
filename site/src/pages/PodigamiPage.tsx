import { useMemo } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { ShareButton } from '../components/ui'
import { usePodiumFile } from '../lib/data'
import { listParam, useUrlState } from '../lib/url'
import { DecadesView } from '../podigami/DecadesView'
import { GridView } from '../podigami/GridView'
import { buildPodigami, decadeOf, trioKey } from '../podigami/model'
import { PodiumRow, TrioSheet } from '../podigami/parts'

export function PodigamiPage({ decades = false }: { decades?: boolean }) {
  const file = usePodiumFile()
  const data = useMemo(() => buildPodigami(file), [file])
  const { decade, year } = useParams()
  const [params, setUrl] = useUrlState()

  const open = listParam(params, 'trio').flatMap((id) => data.drivers.get(id) ?? [])
  const latest = data.races.findLast((r) => r.firsts.length)
  const repeated = useMemo(
    () => [...data.trios.values()].sort((a, b) => b.races.length - a.races.length).slice(0, 8),
    [data],
  )
  // Set by driver links in the decades view, so there is a way back to where they started.
  const from = params.get('from')
  const fromYear = from && /^\d{4}$/.test(from) ? `${decadeOf(Number(from))}/${from}` : null
  const fromPath = fromYear ?? (from && /^\d{4}s$/.test(from) ? from : '')
  const openTrio = (ids: string[]) => setUrl({ trio: ids.join() }, true)

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead-text">
          <h1>Podigami</h1>
          <p>
            A podium trio that has never happened before. {data.races.length.toLocaleString('en')} races
            since 1950 have produced {data.trios.size} of them, ignoring finishing order.
          </p>
        </div>
        <div className="masthead-actions">
          <nav className="segmented" aria-label="Podigami views">
            <NavLink to="/podigami" end>
              By driver
            </NavLink>
            <NavLink to="/podigami/decades">By decade</NavLink>
          </nav>
          <ShareButton title="Podigami: F1 podium trios" />
        </div>
      </header>

      {decades ? (
        <DecadesView data={data} decade={decade} year={year} />
      ) : (
        <>
          {from && (
            <Link className="btn back-link" to={`/podigami/decades/${fromPath}`}>
              ‹ Back to {fromPath ? from : 'all decades'}
            </Link>
          )}
          <GridView data={data} onOpen={openTrio} />
          <div className="split">
            {latest && (
              <section>
                <h2>Latest podigami</h2>
                <PodiumRow race={latest} />
              </section>
            )}
            <section>
              <h2>Most repeated trios</h2>
              <ul className="choices">
                {repeated.map((t) => (
                  <li key={t.key}>
                    <button type="button" onClick={() => openTrio(t.drivers.map((d) => d.id))}>
                      <span>{t.drivers.map((d) => d.name).join(', ')}</span>
                      <small>{t.races.length} times</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      {open.length === 3 && (
        <TrioSheet
          drivers={open}
          trio={data.trios.get(trioKey(open.map((d) => d.id)))}
          oldest={params.get('sort') === 'oldest'}
          onSort={(oldest) => setUrl({ sort: oldest ? 'oldest' : null })}
          onClose={() => setUrl({ trio: null, sort: null })}
        />
      )}
    </div>
  )
}
