import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, isMockMode } from './lib/api'
import { fmtPct } from './lib/format'
import { HomePage } from './pages/HomePage'
import { TokenPage } from './pages/TokenPage'
import { CompareView } from './components/CompareView'
import { WatchlistView } from './components/WatchlistView'
import { LeaderboardView } from './components/LeaderboardView'
import { PoweredByFooter } from './components/Attribution'

const navCls = ({ isActive }: { isActive: boolean }) =>
  `text-[13px] font-semibold transition-colors ${isActive ? 'text-accent' : 'text-muted hover:text-text'}`

function Header() {
  const { data } = useQuery({
    queryKey: ['sol'],
    queryFn: () => api.solPrice(),
    staleTime: 60_000,
  })
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
        <Link to="/" className="text-[15px] font-bold tracking-wide text-accent">
          ◉ LONG TAIL RADAR
        </Link>
        <nav className="flex items-center gap-5" aria-label="Main">
          <NavLink to="/" end className={navCls}>
            Radar
          </NavLink>
          <NavLink to="/leaderboard" className={navCls}>
            Leaderboard
          </NavLink>
          <NavLink to="/compare" className={navCls}>
            Compare
          </NavLink>
          <NavLink to="/watchlist" className={navCls}>
            Watchlist
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-[12px] text-muted">
          {data && (
            <span className="num">
              SOL ${data.usd.toFixed(2)}{' '}
              <span className={(data.change24hPct ?? 0) >= 0 ? 'text-alive' : 'text-dead'}>
                {fmtPct(data.change24hPct)}
              </span>
            </span>
          )}
          {isMockMode && (
            <span className="rounded border border-fading/40 bg-fading/10 px-2 py-0.5 text-fading">
              Sample data
            </span>
          )}
          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:underline"
          >
            Powered by CoinGecko
          </a>
        </div>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-text">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/token/:mint" element={<TokenPage />} />
          <Route path="/compare" element={<CompareView />} />
          <Route path="/watchlist" element={<WatchlistView />} />
          <Route path="/leaderboard" element={<LeaderboardView />} />
          <Route
            path="*"
            element={
              <p className="py-10 text-center text-sm text-muted">
                Page not found. <Link to="/" className="text-accent hover:underline">Back to the Radar →</Link>
              </p>
            }
          />
        </Routes>
      </main>
      <PoweredByFooter />
    </div>
  )
}
