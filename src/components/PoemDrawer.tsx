import { useEffect, useState } from 'react'
import type { AppData } from '../data/load'
import { useFilters } from '../store/useFilters'
import { poemImageryUrl } from '../utils/imagery'
import { examBadgeClass, EXAM_LABELS } from '../utils/search'

export function PoemDrawer({ data }: { data: AppData }) {
  const {
    selectedId,
    setSelectedId,
    toggleAuthor,
    toggleMetaphor,
    setPlaces,
    toggleExamLevel,
    setView,
  } = useFilters()

  const poem = data.poems.find((p) => p.id === selectedId) ?? null
  const byId = new Map(data.poems.map((p) => [p.id, p]))
  const placeById = new Map(data.places.map((p) => [p.id, p]))
  const [imgOk, setImgOk] = useState(true)

  useEffect(() => {
    setImgOk(true)
  }, [poem?.id])

  useEffect(() => {
    if (!poem) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null)
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        const idx = data.poems.findIndex((p) => p.id === poem.id)
        if (idx >= 0 && idx < data.poems.length - 1) setSelectedId(data.poems[idx + 1].id)
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const idx = data.poems.findIndex((p) => p.id === poem.id)
        if (idx > 0) setSelectedId(data.poems[idx - 1].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [poem, data.poems, setSelectedId])

  if (!poem) return null

  return (
    <>
      <button
        type="button"
        className="drawer-backdrop"
        aria-label="关闭详情"
        onClick={() => setSelectedId(null)}
      />
      <aside className="drawer" role="dialog" aria-labelledby="poem-title">
        <div className="drawer-head">
          <div>
            <h2 id="poem-title">{poem.title}</h2>
            <div className="chip-row" style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                className="chip on"
                onClick={() => {
                  toggleAuthor(poem.author)
                  setView('author')
                }}
              >
                {poem.author}
              </button>
              <span className="chip">{poem.era}</span>
              <span className="chip">{poem.yearLabel}</span>
              <span className="chip">{poem.form}</span>
              <span className={examBadgeClass(poem.exam.level)}>
                {EXAM_LABELS[poem.exam.level]}
              </span>
            </div>
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => setSelectedId(null)}>
            关闭
          </button>
        </div>
        <div className="drawer-body">
          {imgOk ? (
            <figure className="poem-imagery">
              <img
                src={poemImageryUrl(poem.id)}
                alt={`${poem.title}·意象`}
                loading="lazy"
                onError={() => setImgOk(false)}
              />
            </figure>
          ) : null}
          <p className="section-label">正文 · 第 {poem.id} 首</p>
          <div className="verse">
            {poem.lines.map((line, i) => (
              <div key={`${poem.id}-${i}`}>{line}</div>
            ))}
          </div>

          <p className="section-label">历史背景</p>
          <p>{poem.background}</p>
          {poem.exam.level <= 1 && (
            <p style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--ink-mute)' }}>
              （轻量标注）
            </p>
          )}

          <p className="section-label">考点提示</p>
          <p>{poem.exam.tip}</p>
          <div className="chip-row" style={{ marginTop: '0.5rem' }}>
            {poem.exam.focus.map((f) => (
              <span key={f} className="chip">
                {f}
              </span>
            ))}
            <button
              type="button"
              className="chip"
              onClick={() => {
                toggleExamLevel(poem.exam.level)
                setView('exam')
              }}
            >
              同层级
            </button>
          </div>

          {poem.exam.mustQuotes?.length ? (
            <>
              <p className="section-label">宜记名句</p>
              <ul className="quote-list">
                {poem.exam.mustQuotes.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </>
          ) : null}

          <p className="section-label">地点</p>
          <div className="chip-row">
            {(poem.places ?? []).map((id) => {
              const place = placeById.get(id)
              if (!place || place.id === 'unknown') {
                return (
                  <span key={id} className="chip">
                    地点未详
                  </span>
                )
              }
              return (
                <button
                  key={id}
                  type="button"
                  className="chip on"
                  onClick={() => {
                    setPlaces([id])
                    setView('map')
                  }}
                >
                  {place.name}
                </button>
              )
            })}
          </div>

          <p className="section-label">主题 / 隐喻</p>
          <div className="chip-row">
            {poem.themes.map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
            {poem.metaphors.map((m) => (
              <button
                key={m}
                type="button"
                className="chip on"
                onClick={() => {
                  toggleMetaphor(m)
                  setView('metaphor')
                }}
              >
                {m}
              </button>
            ))}
          </div>

          {poem.relatedIds.length ? (
            <>
              <p className="section-label">相关篇目</p>
              <div className="related">
                {poem.relatedIds.map((id) => {
                  const r = byId.get(id)
                  if (!r) return null
                  return (
                    <button key={id} type="button" onClick={() => setSelectedId(id)}>
                      {r.id}. {r.title} · {r.author}
                    </button>
                  )
                })}
              </div>
            </>
          ) : null}

          <p
            className="section-label"
            style={{ marginTop: '1.5rem', opacity: 0.7 }}
          >
            ← → 切换相邻篇目 · Esc 关闭
          </p>
        </div>
      </aside>
    </>
  )
}
