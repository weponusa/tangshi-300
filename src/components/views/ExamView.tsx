import type { ExamLevel, Poem } from '../../types/poem'
import { useFilters } from '../../store/useFilters'
import { EXAM_LABELS } from '../../utils/search'

const TIERS: ExamLevel[] = [3, 2, 1, 0]

export function ExamView({ filtered }: { filtered: Poem[] }) {
  const { setSelectedId } = useFilters()

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>考点看板</h2>
        <span className="meta">L3 置顶 · 适合冲刺扫盲</span>
      </div>
      <div className="exam-board">
        {TIERS.map((level) => {
          const list = filtered.filter((p) => p.exam.level === level)
          if (!list.length) return null
          return (
            <section key={level} className={`exam-tier l${level}`}>
              <h3>
                {EXAM_LABELS[level]}
                <span style={{ marginLeft: '0.5rem', color: 'var(--ink-mute)', fontWeight: 400 }}>
                  {list.length} 首
                </span>
              </h3>
              <div className="exam-grid">
                {list.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="exam-item"
                    onClick={() => setSelectedId(p.id)}
                  >
                    <div className="t">
                      {p.id}. {p.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-mute)', marginBottom: 4 }}>
                      {p.author} · {p.exam.focus.slice(0, 2).join(' / ')}
                    </div>
                    <div className="tip">{p.exam.tip}</div>
                  </button>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
