import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { Picker, Segmented } from '../components/ui'
import { plural } from '../lib/format'
import { useUrlState } from '../lib/url'
import { fullLabel, partnersOf, trioKey, type Driver, type Partner, type Podigami, type Trio } from './model'
import { PodiumRow } from './parts'

const TOP = 10
type Show = 'top' | 'current' | 'all'

/**
 * Scorigami needs two axes and a podium has three people, so fix one driver: rows and columns
 * are their podium partners, and each square is one trio.
 */
export function GridView({ data, onOpen }: { data: Podigami; onOpen: (ids: string[]) => void }) {
  const [params, setUrl] = useUrlState()
  const [picking, setPicking] = useState(false)
  const [preview, setPreview] = useState<[Driver, Driver] | null>(null)
  const touched = useRef(false)

  const ranked = useMemo(
    () =>
      [...data.drivers.values()].sort((a, b) => b.podiums - a.podiums || a.name.localeCompare(b.name)),
    [data],
  )
  const driver =
    data.drivers.get(params.get('driver') ?? '') ?? data.drivers.get('max-verstappen') ?? ranked[0]
  const partners = useMemo(() => partnersOf(data, driver), [data, driver])
  const current = partners.filter((p) => p.driver.active)
  const canCurrent = driver.active && current.length >= 2

  const asked = params.get('show')
  const show: Show = asked === 'all' ? 'all' : asked === 'current' && canCurrent ? 'current' : 'top'
  const shown = show === 'all' ? partners : show === 'current' ? current : partners.slice(0, TOP)
  const focus = shown.find((p) => p.driver.id === params.get('with'))

  const trioOf = (a: Driver, b: Driver) => data.trios.get(trioKey([driver.id, a.id, b.id]))
  const mine = new Set(partners.flatMap((p) => p.trios))
  let done = 0
  shown.forEach((a, r) => shown.slice(0, r).forEach((b) => (done += trioOf(a.driver, b.driver) ? 1 : 0)))
  const squares = (shown.length * (shown.length - 1)) / 2

  const seen = preview ? trioOf(...preview) : undefined
  const focusOn = (p: Partner) => {
    setPreview(null)
    setUrl({ with: p === focus ? null : p.driver.id })
  }
  const isPreview = (a: Driver, b: Driver) => preview?.[0] === a && preview[1] === b

  return (
    <>
      <div className="grid-tools">
        <button type="button" className="driver-pick" onClick={() => setPicking(true)}>
          <span className="sr-only">Change driver: </span>
          {fullLabel(driver)}
          <span aria-hidden>▾</span>
        </button>
        <Segmented<Show>
          label="Partners shown"
          value={show}
          options={[
            ...(partners.length > TOP ? [{ value: 'top' as const, label: `Top ${TOP}` }] : []),
            ...(canCurrent ? [{ value: 'current' as const, label: 'Racing now' }] : []),
            ...(partners.length > TOP || canCurrent
              ? [{ value: 'all' as const, label: `All ${partners.length}` }]
              : []),
          ]}
          onChange={(v) => {
            setPreview(null)
            setUrl({ show: v === 'top' ? null : v, with: null })
          }}
        />
        <p>
          {plural(driver.podiums, 'podium')} in {plural(mine.size, 'different trio')}.{' '}
          <span className="dim">
            {done} of these {squares} squares are filled.
          </span>
        </p>
      </div>

      <div className="grid-layout">
        <div className="grid-scroll">
          <table
            className={shown.length > 14 ? 'trio-grid dense' : 'trio-grid'}
            style={{ '--cols': Math.max(1, shown.length - 1) } as CSSProperties}
          >
            <caption className="sr-only">
              Trios including {driver.name}. Each square is {driver.name} plus the row and column drivers.
            </caption>
            <thead>
              <tr>
                <td />
                {shown.slice(0, -1).map((p) => (
                  <th key={p.driver.id} scope="col">
                    <PartnerButton
                      driver={p.driver}
                      short
                      on={p === focus}
                      onClick={() => focusOn(p)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(1).map((row, r) => (
                <tr key={row.driver.id}>
                  <th scope="row">
                    <PartnerButton
                      driver={row.driver}
                      on={row === focus}
                      onClick={() => focusOn(row)}
                    />
                  </th>
                  {shown.slice(0, r + 1).map((col) => {
                    const trio = trioOf(row.driver, col.driver)
                    const n = trio?.races.length ?? 0
                    const possible = !n && driver.active && row.driver.active && col.driver.active
                    const dimmed = focus && row !== focus && col !== focus
                    return (
                      <td key={col.driver.id}>
                        <button
                          type="button"
                          className={[
                            'cell',
                            n ? `n${n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1}` : possible ? 'open' : '',
                            dimmed ? 'faded' : '',
                            isPreview(row.driver, col.driver) ? 'now' : '',
                          ].join(' ')}
                          aria-label={`${driver.name}, ${row.driver.name}, ${col.driver.name}: ${n ? plural(n, 'podium') : 'never'}`}
                          onPointerEnter={(e) =>
                            e.pointerType === 'mouse' && setPreview([row.driver, col.driver])
                          }
                          onPointerDown={(e) => {
                            // No hover on touch: the first tap previews, the second opens.
                            touched.current =
                              e.pointerType !== 'mouse' && !isPreview(row.driver, col.driver)
                          }}
                          onFocus={() => !touched.current && setPreview([row.driver, col.driver])}
                          onClick={(e) => {
                            setPreview([row.driver, col.driver])
                            if (touched.current) {
                              touched.current = false
                              // Keep the square clear of the preview pinned below it.
                              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                            } else onOpen([driver.id, row.driver.id, col.driver.id])
                          }}
                        >
                          {n || ''}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="legend">
            <li>
              <i className="cell n1" /> Once
            </li>
            <li>
              <i className="cell n2" /> 2–3
            </li>
            <li>
              <i className="cell n3" /> 4–7
            </li>
            <li>
              <i className="cell n4" /> 8 or more
            </li>
            <li>
              <i className="cell" /> Never
            </li>
            <li>
              <i className="cell open" /> Never, still possible
            </li>
          </ul>
        </div>

        <aside className={preview || focus ? 'peek pinned' : 'peek'} aria-live="polite">
          {(preview || focus) && (
            <button
              type="button"
              className="close"
              aria-label="Close preview"
              onClick={() => {
                setPreview(null)
                if (!preview) setUrl({ with: null })
              }}
            >
              ×
            </button>
          )}
          {preview ? (
            <>
              <h2>
                {[driver, ...preview].map((d) => (
                  <span key={d.id} className="trio-name">
                    {fullLabel(d)}
                  </span>
                ))}
              </h2>
              {seen ? (
                <>
                  <p>{seen.races.length === 1 ? 'Happened once' : 'Most recent of ' + seen.races.length}</p>
                  <PodiumRow race={seen.races.at(-1)!} focus={seen.drivers} />
                  {seen.races.length > 1 && (
                    <button type="button" className="btn" onClick={() => onOpen(seen.drivers.map((d) => d.id))}>
                      See all {seen.races.length}
                    </button>
                  )}
                </>
              ) : (
                <p>
                  Never shared a podium.
                  {[driver, ...preview].every((d) => d.active) && ' All three are racing now, so they still could.'}
                </p>
              )}
            </>
          ) : focus ? (
            <Thirds driver={driver} partner={focus.driver} trios={focus.trios} onOpen={onOpen} />
          ) : (
            <p className="dim">
              Each square is {driver.name} with the two drivers it lines up with. Point at one to see
              their latest podium, or select it for all of them. Select a name to list everyone who
              completed that pair.
            </p>
          )}
        </aside>
      </div>

      {picking && (
        <Picker
          title="Choose a driver"
          placeholder={`Search ${ranked.length} podium finishers`}
          choices={ranked.map((d) => ({
            id: d.id,
            label: fullLabel(d),
            detail: plural(d.podiums, 'podium'),
          }))}
          selected={[driver.id]}
          onPick={(id) => {
            setPicking(false)
            setPreview(null)
            setUrl({ driver: id, show: null, with: null }, true)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  )
}

function PartnerButton({
  driver,
  short = false,
  on,
  onClick,
}: {
  driver: Driver
  short?: boolean
  on: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="partner" aria-pressed={on} aria-label={fullLabel(driver)} title={fullLabel(driver)} onClick={onClick}>
      {!short && <span className="full">{driver.name}</span>}
      <b>{driver.code}</b>
    </button>
  )
}

function Thirds({
  driver,
  partner,
  trios,
  onOpen,
}: {
  driver: Driver
  partner: Driver
  trios: Trio[]
  onOpen: (ids: string[]) => void
}) {
  const rows = trios
    .map((t) => ({ trio: t, third: t.drivers.find((d) => d !== driver && d !== partner)! }))
    .sort((a, b) => b.trio.races.length - a.trio.races.length || a.third.name.localeCompare(b.third.name))
  return (
    <>
      <h2>
        <span className="trio-name">{fullLabel(driver)}</span>
        <span className="trio-name">{fullLabel(partner)}</span>
      </h2>
      <p>{plural(rows.length, 'driver')} completed this podium</p>
      <ul className="choices">
        {rows.map(({ trio, third }) => (
          <li key={trio.key}>
            <button type="button" onClick={() => onOpen(trio.drivers.map((d) => d.id))}>
              <span>{fullLabel(third)}</span>
              <small>{plural(trio.races.length, 'time')}</small>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
