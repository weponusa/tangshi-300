export type Era = '初唐' | '盛唐' | '中唐' | '晚唐'
export type ExamLevel = 3 | 2 | 1 | 0

export type PoemExam = {
  level: ExamLevel
  focus: string[]
  tip: string
  mustQuotes?: string[]
}

export type Poem = {
  id: number
  title: string
  author: string
  form: string
  era: Era
  yearApprox: number
  yearLabel: string
  lines: string[]
  themes: string[]
  metaphors: string[]
  places: string[]
  background: string
  exam: PoemExam
  relatedIds: number[]
}

export type Place = {
  id: string
  name: string
  region: string
  lon: number
  lat: number
  note: string
}

export type Author = {
  name: string
  era: Era
  count: number
  bio: string
  born?: number
  died?: number
  yearSpan?: string
}

export type Metaphor = {
  id: string
  label: string
  meaning: string
  keywords: string[]
}

export type EraInfo = {
  id: Era
  label: string
  years: string
  summary: string
  poets: string[]
}

export type ViewId = 'order' | 'author' | 'era' | 'metaphor' | 'exam' | 'map'

export type Filters = {
  query: string
  eras: Era[]
  authors: string[]
  themes: string[]
  metaphors: string[]
  places: string[]
  examLevels: ExamLevel[]
  forms: string[]
}
