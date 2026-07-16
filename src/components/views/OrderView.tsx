import type { Poem } from '../../types/poem'
import { useFilters } from '../../store/useFilters'
import { examBadgeClass, EXAM_LABELS } from '../../utils/search'

export function OrderView({
  all,
  filtered,
}: {
  all: Poem[]
  filtered: Poem[]
}) {
  const { setSelectedId, selectedId } = useFilters()
  const hitIds = new Set(filtered.map((p) => p.id))

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>选集顺序</h2>
        <span className="meta">
          显示 {filtered.length} / {all.length} 首
        </span>
      </div>

      <div className="order-rail" aria-hidden>
        {all.map((p) => (
          <span
            key={p.id}
            className={`rail-dot ${hitIds.has(p.id) ? 'hit' : 'dim'}`}
            title={`#${p.id} ${p.title}`}
          />
        ))}
      </div>

      <div className="poem-list">
        {filtered.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`poem-row ${selectedId === p.id ? 'active' : ''}`}
            onClick={() => setSelectedId(p.id)}
          >
            <span className="ord">{String(p.id).padStart(3, '0')}</span>
            <span className="title">{p.title}</span>
            <span className={examBadgeClass(p.exam.level)}>{EXAM_LABELS[p.exam.level]}</span>
            <span className="sub">
              {p.author} · {p.era} · {p.form}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
