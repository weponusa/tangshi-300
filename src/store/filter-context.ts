import { createContext } from 'react'
import type { ExamLevel, Era, Filters, ViewId } from '../types/poem'

export type FilterCtx = {
  view: ViewId
  setView: (v: ViewId) => void
  filters: Filters
  setQuery: (q: string) => void
  toggleEra: (e: Era) => void
  toggleAuthor: (a: string) => void
  setAuthors: (authors: string[]) => void
  toggleTheme: (t: string) => void
  toggleMetaphor: (m: string) => void
  togglePlace: (p: string) => void
  setPlaces: (places: string[]) => void
  toggleExamLevel: (l: ExamLevel) => void
  toggleForm: (f: string) => void
  clearFilters: () => void
  selectedId: number | null
  setSelectedId: (id: number | null) => void
  started: boolean
  start: (view?: ViewId) => void
}

export const FilterContext = createContext<FilterCtx | null>(null)
