import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { ExamLevel, Era, Filters, ViewId } from '../types/poem'
import { FilterContext, type FilterCtx } from './filter-context'

const emptyFilters: Filters = {
  query: '',
  eras: [],
  authors: [],
  themes: [],
  metaphors: [],
  places: [],
  examLevels: [],
  forms: [],
}

function toggleIn<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
}

export function FilterProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<ViewId>('exam')
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [started, setStarted] = useState(false)

  const start = useCallback((v: ViewId = 'exam') => {
    setView(v)
    setStarted(true)
  }, [])

  const value = useMemo<FilterCtx>(
    () => ({
      view,
      setView,
      filters,
      setQuery: (q) => setFilters((f) => ({ ...f, query: q })),
      toggleEra: (e: Era) => setFilters((f) => ({ ...f, eras: toggleIn(f.eras, e) })),
      toggleAuthor: (a) => setFilters((f) => ({ ...f, authors: toggleIn(f.authors, a) })),
      setAuthors: (authors) => setFilters((f) => ({ ...f, authors })),
      toggleTheme: (t) => setFilters((f) => ({ ...f, themes: toggleIn(f.themes, t) })),
      toggleMetaphor: (m) =>
        setFilters((f) => ({ ...f, metaphors: toggleIn(f.metaphors, m) })),
      togglePlace: (p) => setFilters((f) => ({ ...f, places: toggleIn(f.places, p) })),
      setPlaces: (places) => setFilters((f) => ({ ...f, places })),
      toggleExamLevel: (l: ExamLevel) =>
        setFilters((f) => ({ ...f, examLevels: toggleIn(f.examLevels, l) })),
      toggleForm: (form) => setFilters((f) => ({ ...f, forms: toggleIn(f.forms, form) })),
      clearFilters: () => setFilters(emptyFilters),
      selectedId,
      setSelectedId,
      started,
      start,
    }),
    [view, filters, selectedId, started, start],
  )

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
}
