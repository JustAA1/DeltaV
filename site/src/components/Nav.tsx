import { Link, NavLink } from 'react-router-dom'

const TABS = [
  { to: '/', label: 'Standings', icon: 'M4 6h16M4 12h11M4 18h7' },
  { to: '/what-if', label: 'What If', icon: 'M5 19V5M5 12h6c4 0 4-7 8-7M11 12c4 0 4 7 8 7' },
  { to: '/podigami', label: 'Podigami', icon: 'M4 4v16h16v-5h-5v-5H9V4z' },
]

export function Nav() {
  return (
    <header className="nav">
      <Link to="/" className="wordmark" aria-label="DeltaV home">
        Delta<b>V</b>
      </Link>
      <nav className="tabs" aria-label="Main">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d={tab.icon} />
            </svg>
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <a className="source" href="https://github.com/JustAA1/DeltaV" target="_blank" rel="noreferrer">
        GitHub
      </a>
    </header>
  )
}
