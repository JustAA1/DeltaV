import { plural } from '../lib/format'
import { Bar, Segmented, Sheet } from '../components/ui'
import { fullLabel, type Driver, type Race, type Trio } from './model'

/** One podium. `focus` dims drivers who are not part of the trio being viewed. */
export function PodiumRow({ race, focus }: { race: Race; focus?: Driver[] }) {
  return (
    <article className={race.firsts.length ? 'podium first' : 'podium'}>
      <header>
        <h3>
          {race.year} {race.event}
        </h3>
        {race.url && (
          <a href={race.url} target="_blank" rel="noreferrer">
            Full result<span aria-hidden> ↗</span>
            <span className="sr-only"> of the {race.year} {race.event} on formula1.com</span>
          </a>
        )}
      </header>
      <ol>
        {[1, 2, 3].map((place) => {
          const step = race.podium.filter((p) => p.place === place)
          return (
            <li key={place}>
              <b>P{place}</b>
              {step.length === 0 && <span className="dim">Not awarded</span>}
              {step.map((p) => (
                <span
                  key={p.driver.id}
                  className={focus && !focus.includes(p.driver) ? 'who dim' : 'who'}
                  title={p.team}
                >
                  <Bar color={p.color} />
                  {p.driver.name}
                </span>
              ))}
            </li>
          )
        })}
      </ol>
      {(race.firsts.length > 0 || race.shared || race.indy || race.note) && (
        <footer>
          {race.firsts.length > 0 && (
            <span className="badge first">
              {race.firsts.length > 1 ? `${race.firsts.length} podigamis` : 'Podigami'}
            </span>
          )}
          {race.shared && (
            <span className="badge" title="Drivers could take over a teammate’s car, and both were credited">
              Shared drive
            </span>
          )}
          {race.indy && (
            <span className="badge" title="The Indianapolis 500 counted toward the championship from 1950 to 1960">
              Indy 500, championship round
            </span>
          )}
          {race.note && <p>{race.note}</p>}
        </footer>
      )}
    </article>
  )
}

export function TrioSheet({
  drivers,
  trio,
  oldest,
  onSort,
  onClose,
}: {
  drivers: Driver[]
  trio?: Trio
  oldest: boolean
  onSort: (oldest: boolean) => void
  onClose: () => void
}) {
  const races = trio ? (oldest ? trio.races : [...trio.races].reverse()) : []
  const possible = drivers.every((d) => d.active)
  return (
    <Sheet
      title={drivers.map((d) => (
        <span key={d.id} className="trio-name">
          {fullLabel(d)}
        </span>
      ))}
      onClose={onClose}
    >
      {races.length === 0 ? (
        <p>
          These three have never shared a podium.{' '}
          {possible
            ? 'All of them are still racing, so it could be the next podigami.'
            : 'They no longer all race, so it’s unlikely to happen now.'}
        </p>
      ) : (
        <>
          <div className="sheet-tools">
            <p>{plural(races.length, 'podium')} together</p>
            {races.length > 1 && (
              <Segmented
                label="Order"
                value={oldest ? 'oldest' : 'newest'}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                ]}
                onChange={(v) => onSort(v === 'oldest')}
              />
            )}
          </div>
          {races.map((r) => (
            <PodiumRow key={r.key} race={r} focus={drivers} />
          ))}
        </>
      )}
    </Sheet>
  )
}
