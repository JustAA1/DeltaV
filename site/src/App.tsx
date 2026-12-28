import { Component, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Nav } from './components/Nav'
import { PodigamiPage } from './pages/PodigamiPage'
import { StandingsPage } from './pages/StandingsPage'
import { WhatIfPage } from './pages/WhatIfPage'

class LoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page notice" role="alert">
        <h1>That didn’t load</h1>
        <p>Check the link or your connection, then try again.</p>
        <p>
          <button type="button" className="btn" onClick={() => this.setState({ failed: false })}>
            Try again
          </button>{' '}
          <a className="btn" href="/">
            Go to standings
          </a>
        </p>
      </div>
    )
  }
}

/** Links from before the redesign. */
function OldLeaderboard() {
  const old = new URLSearchParams(useLocation().search)
  const view = old.get('f15') === '1' ? 'f15' : old.get('rev') === '1' ? 'reversed' : null
  return <Navigate to={view ? `/?view=${view}` : '/'} replace />
}

function Screens() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0) // returns a promise in newer browsers, so it can't be the effect's result
  }, [pathname])
  return (
    <LoadBoundary key={pathname}>
      <Suspense fallback={<div className="page loading">Loading results…</div>}>
        <Routes>
          <Route path="/" element={<StandingsPage />} />
          <Route path="/what-if" element={<WhatIfPage />} />
          <Route path="/podigami" element={<PodigamiPage />} />
          <Route path="/podigami/decades/:decade?/:year?" element={<PodigamiPage decades />} />
          <Route path="/leaderboard" element={<OldLeaderboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </LoadBoundary>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Nav />
      <main>
        <Screens />
      </main>
    </BrowserRouter>
  )
}
