import { useState } from 'react'
import type { AppData } from '../data/load'
import { useFilters } from '../store/useFilters'
import type { Era, ExamLevel } from '../types/poem'
import { EXAM_LABELS } from '../utils/search'

const ERAS: Era[] = ['初唐', '盛唐', '中唐', '晚唐']
const LEVELS: ExamLevel[] = [3, 2, 1, 0]

export function FilterBar({ data }: { data: AppData }) {
  const {
    filters,
    setQuery,
    toggleEra,
    toggleExamLevel,
    toggleMetaphor,
    togglePlace,
    toggleTheme,
    toggleForm,
    clearFilters,
  } = useFilters()
  const [open, setOpen] = useState(false)

  const themes = [...new Set(data.poems.flatMap((p) => p.themes))].sort((a, b) =>
    a.localeCompare(b, 'zh'),
  )
  const forms = [...new Set(data.poems.map((p) => p.form))]
  const topPlaces = data.places.filter((p) => p.id !== 'unknown').slice(0, 12)
  const activeCount =
    filters.eras.length +
    filters.examLevels.length +
    filters.metaphors.length +
    filters.places.length +
    filters.themes.length +
    filters.forms.length +
    (filters.query ? 1 : 0)

  return (
    <aside className="filter-panel">
      <div className="filter-head">
        <h3>全局筛选{activeCount ? ` · ${activeCount}` : ''}</h3>
        <button
          type="button"
          className="chip filter-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? '收起' : '展开'}
        </button>
      </div>
      <input
        className="search-input"
        type="search"
        placeholder="搜题名 / 句子 / 作者…"
        value={filters.query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="搜索"
      />

      <div className={`filter-body ${open ? 'open' : ''}`}>
        <div className="filter-group">
          <label>时代</label>
          <div className="chip-row">
            {ERAS.map((e) => (
              <button
                key={e}
                type="button"
                className={`chip ${filters.eras.includes(e) ? 'on' : ''}`}
                onClick={() => toggleEra(e)}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <label>考点层级</label>
          <div className="chip-row">
            {LEVELS.map((l) => (
              <button
                key={l}
                type="button"
                className={`chip ${filters.examLevels.includes(l) ? 'on' : ''}`}
                onClick={() => toggleExamLevel(l)}
              >
                {EXAM_LABELS[l]}
              </button>
            ))}
          </div>
        </div>

      <div className="filter-group">
        <label>隐喻意象</label>
        <div className="chip-row">
          {data.metaphors.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip ${filters.metaphors.includes(m.id) ? 'on' : ''}`}
              onClick={() => toggleMetaphor(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <label>地点（节选）</label>
        <div className="chip-row">
          {topPlaces.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${filters.places.includes(p.id) ? 'on' : ''}`}
              onClick={() => togglePlace(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <label>主题（节选）</label>
          <div className="chip-row">
            {themes.slice(0, 12).map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${filters.themes.includes(t) ? 'on' : ''}`}
                onClick={() => toggleTheme(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <label>体裁</label>
          <div className="chip-row">
            {forms.map((f) => (
              <button
                key={f}
                type="button"
                className={`chip ${filters.forms.includes(f) ? 'on' : ''}`}
                onClick={() => toggleForm(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-actions">
          <button type="button" className="btn btn-ghost" onClick={clearFilters}>
            清空
          </button>
        </div>
      </div>
    </aside>
  )
}
