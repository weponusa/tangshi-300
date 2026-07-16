import type { Filters, Poem } from '../types/poem'

export function filterPoems(
  poems: Poem[],
  filters: Filters,
  options?: { ignoreEras?: boolean; ignoreAuthors?: boolean; ignorePlaces?: boolean },
): Poem[] {
  const q = filters.query.trim().toLowerCase()
  const ignoreEras = options?.ignoreEras ?? false
  const ignoreAuthors = options?.ignoreAuthors ?? false
  const ignorePlaces = options?.ignorePlaces ?? false
  return poems.filter((p) => {
    if (!ignoreEras && filters.eras.length && !filters.eras.includes(p.era)) return false
    if (!ignoreAuthors && filters.authors.length && !filters.authors.includes(p.author))
      return false
    if (filters.themes.length && !filters.themes.some((t) => p.themes.includes(t)))
      return false
    if (
      filters.metaphors.length &&
      !filters.metaphors.some((m) => p.metaphors.includes(m))
    )
      return false
    if (
      !ignorePlaces &&
      filters.places.length &&
      !filters.places.some((pl) => (p.places ?? []).includes(pl))
    )
      return false
    if (filters.examLevels.length && !filters.examLevels.includes(p.exam.level))
      return false
    if (filters.forms.length && !filters.forms.includes(p.form)) return false
    if (!q) return true
    const hay = [
      p.title,
      p.author,
      p.form,
      ...p.lines,
      ...p.themes,
      ...(p.places ?? []),
      p.exam.tip,
      ...(p.exam.mustQuotes ?? []),
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}

export const EXAM_LABELS: Record<number, string> = {
  3: 'L3 课标高频',
  2: 'L2 常见赏析',
  1: 'L1 拓展了解',
  0: 'L0 辑录备查',
}

export function examBadgeClass(level: number): string {
  return `badge badge-l${level}`
}
