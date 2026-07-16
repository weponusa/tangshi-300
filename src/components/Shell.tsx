import { useMemo } from 'react'
import type { AppData } from '../data/load'
import { useFilters } from '../store/useFilters'
import type { ViewId } from '../types/poem'
import { filterPoems } from '../utils/search'
import { FilterBar } from './FilterBar'
import { PoemDrawer } from './PoemDrawer'
import { AuthorView } from './views/AuthorView'
import { EraView } from './views/EraView'
import { ExamView } from './views/ExamView'
import { MapView } from './views/MapView'
import { MetaphorView } from './views/MetaphorView'
import { OrderView } from './views/OrderView'

const TABS: { id: ViewId; label: string }[] = [
  { id: 'exam', label: '考点' },
  { id: 'order', label: '顺序' },
  { id: 'author', label: '诗人' },
  { id: 'era', label: '时代' },
  { id: 'map', label: '地图' },
  { id: 'metaphor', label: '隐喻' },
]

export function Shell({ data }: { data: AppData }) {
  const { view, setView, filters, start } = useFilters()
  const filtered = useMemo(() => filterPoems(data.poems, filters), [data.poems, filters])

  return (
    <div className="shell">
      <header className="topbar">
        <button type="button" className="brand-mini" onClick={() => start('exam')}>
          唐诗三百首
        </button>
        <nav className="nav-tabs" aria-label="线索切换">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`nav-tab ${view === t.id ? 'active' : ''}`}
              onClick={() => setView(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <div className="main">
        <FilterBar data={data} />
        {view === 'order' && <OrderView all={data.poems} filtered={filtered} />}
        {view === 'author' && <AuthorView data={data} />}
        {view === 'era' && <EraView data={data} />}
        {view === 'map' && <MapView data={data} />}
        {view === 'metaphor' && <MetaphorView data={data} filtered={filtered} />}
        {view === 'exam' && <ExamView filtered={filtered} />}
      </div>
      <PoemDrawer data={data} />
    </div>
  )
}
