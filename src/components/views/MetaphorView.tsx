import { useMemo, useState } from 'react'
import type { AppData } from '../../data/load'
import type { Poem } from '../../types/poem'
import { useFilters } from '../../store/useFilters'

export function MetaphorView({
  data,
  filtered,
}: {
  data: AppData
  filtered: Poem[]
}) {
  const { setSelectedId, toggleMetaphor, filters } = useFilters()
  const [focus, setFocus] = useState<string | null>(filters.metaphors[0] ?? '月')

  const stats = useMemo(() => {
    return data.metaphors.map((m) => ({
      ...m,
      count: filtered.filter((p) => p.metaphors.includes(m.id)).length,
    }))
  }, [data.metaphors, filtered])

  const focusMeta = stats.find((m) => m.id === focus) ?? stats[0]
  const poems = filtered.filter((p) => p.metaphors.includes(focusMeta?.id ?? '')).slice(0, 30)

  const w = 640
  const h = 400
  const cx = w / 2
  const cy = h / 2

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>隐喻图谱</h2>
        <span className="meta">点击意象 → 看寓意与相关诗</span>
      </div>
      <div className="metaphor-layout">
        <div className="graph-wrap">
          <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="隐喻图谱">
            {stats.map((m, i) => {
              const angle = (i / stats.length) * Math.PI * 2 - Math.PI / 2
              const r = 130 + (i % 3) * 18
              const x = cx + Math.cos(angle) * r
              const y = cy + Math.sin(angle) * r
              const size = 8 + Math.sqrt(m.count + 1) * 3.2
              const on = focus === m.id
              return (
                <g
                  key={m.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setFocus(m.id)
                    if (!filters.metaphors.includes(m.id)) toggleMetaphor(m.id)
                  }}
                >
                  <line
                    x1={cx}
                    y1={cy}
                    x2={x}
                    y2={y}
                    stroke={on ? 'rgba(179,58,45,0.35)' : 'rgba(26,24,20,0.1)'}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={size}
                    fill={on ? '#b33a2d' : '#1a1814'}
                    opacity={0.8}
                  />
                  <text x={x} y={y + size + 12} textAnchor="middle" className="node-label">
                    {m.label} ({m.count})
                  </text>
                </g>
              )
            })}
            <circle cx={cx} cy={cy} r="36" fill="rgba(61,92,74,0.15)" stroke="#3d5c4a" />
            <text x={cx} y={cy + 4} textAnchor="middle" className="node-label">
              意象
            </text>
          </svg>
        </div>
        <div>
          {focusMeta ? (
            <div className="side-card" style={{ marginBottom: '0.75rem' }}>
              <h4>{focusMeta.label}</h4>
              <p>{focusMeta.meaning}</p>
            </div>
          ) : null}
          <div className="side-list">
            {poems.map((p) => (
              <button
                key={p.id}
                type="button"
                className="side-card"
                onClick={() => setSelectedId(p.id)}
              >
                <h4>
                  {p.title} · {p.author}
                </h4>
                <p>{p.themes.join(' / ')}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
