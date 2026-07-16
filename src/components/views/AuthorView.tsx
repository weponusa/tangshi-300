import { useMemo, useState } from 'react'
import type { AppData } from '../../data/load'
import { useFilters } from '../../store/useFilters'
import { filterPoems } from '../../utils/search'

export function AuthorView({ data }: { data: AppData }) {
  const { setSelectedId, setAuthors, filters, clearFilters } = useFilters()
  const [focus, setFocus] = useState<string | null>(filters.authors[0] ?? null)

  // 网络图要保留全体诗人；忽略「作者」筛，避免点进后只剩一人、退不回去
  const pool = useMemo(
    () => filterPoems(data.poems, filters, { ignoreAuthors: true }),
    [data.poems, filters],
  )

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of pool) m.set(p.author, (m.get(p.author) || 0) + 1)
    return m
  }, [pool])

  const authors = data.authors
    .filter((a) => counts.has(a.name))
    .sort((a, b) => (counts.get(b.name) || 0) - (counts.get(a.name) || 0))

  const top = authors.slice(0, 36)
  const w = 640
  const h = 420
  const cx = w / 2
  const cy = h / 2

  const nodes = top.map((a, i) => {
    const n = top.length
    const ring = i < 8 ? 0 : i < 20 ? 1 : 2
    const inRing = ring === 0 ? Math.min(8, n) : ring === 1 ? Math.min(12, n - 8) : n - 20
    const idx = ring === 0 ? i : ring === 1 ? i - 8 : i - 20
    const r = ring === 0 ? 70 : ring === 1 ? 140 : 190
    const angle = (idx / Math.max(inRing, 1)) * Math.PI * 2 - Math.PI / 2
    const count = counts.get(a.name) || 1
    const size = 10 + Math.sqrt(count) * 5
    return {
      ...a,
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      size,
      count,
    }
  })

  const focusAuthor = focus ? authors.find((a) => a.name === focus) : null
  const focusPoems = focusAuthor
    ? pool.filter((p) => p.author === focusAuthor.name).slice(0, 40)
    : []

  const authorLocked = filters.authors.length > 0

  function selectAuthor(name: string) {
    if (focus === name) {
      setFocus(null)
      setAuthors([])
      return
    }
    setFocus(name)
    setAuthors([name])
  }

  function backToNetwork() {
    setFocus(null)
    setAuthors([])
  }

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>诗人网络</h2>
        <span className="meta">{authors.length} 位有入选结果</span>
      </div>
      {(focus || authorLocked) && (
        <div className="era-hint">
          {focus ? `正在看：${focus}` : `已筛选：${filters.authors.join('、')}`}
          <button type="button" className="chip on" onClick={backToNetwork}>
            返回网络
          </button>
          {authorLocked ? (
            <button type="button" className="chip" onClick={clearFilters}>
              清除全部筛选
            </button>
          ) : null}
        </div>
      )}
      <div className="author-layout">
        <div className="graph-wrap">
          <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="诗人关系图">
            {nodes.map((n) => (
              <line
                key={`l-${n.name}`}
                x1={cx}
                y1={cy}
                x2={n.x}
                y2={n.y}
                stroke="rgba(26,24,20,0.12)"
                strokeWidth="1"
              />
            ))}
            <g
              style={{ cursor: 'pointer' }}
              onClick={backToNetwork}
              aria-label="返回诗人网络总览"
            >
              <circle cx={cx} cy={cy} r="28" fill="rgba(179,58,45,0.12)" stroke="#b33a2d" />
              <text x={cx} y={cy + 4} textAnchor="middle" className="node-label">
                返回
              </text>
            </g>
            {nodes.map((n) => (
              <g
                key={n.name}
                style={{ cursor: 'pointer' }}
                onClick={() => selectAuthor(n.name)}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.size}
                  fill={focus === n.name ? '#b33a2d' : '#3d5c4a'}
                  opacity={focus && focus !== n.name ? 0.35 : 0.85}
                />
                <text x={n.x} y={n.y + n.size + 12} textAnchor="middle" className="node-label">
                  {n.name}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <div>
          {focusAuthor ? (
            <>
              <div className="side-card" style={{ marginBottom: '0.75rem' }}>
                <h4>
                  {focusAuthor.name}
                  <span
                    style={{
                      marginLeft: '0.5rem',
                      color: 'var(--ink-mute)',
                      fontSize: '0.85rem',
                    }}
                  >
                    {focusAuthor.era} · {focusAuthor.count} 首入选
                  </span>
                </h4>
                <p>{focusAuthor.bio}</p>
              </div>
              <div className="side-list">
                {focusPoems.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="side-card"
                    onClick={() => setSelectedId(p.id)}
                  >
                    <h4>
                      {p.id}. {p.title}
                    </h4>
                    <p>{p.exam.tip}</p>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="side-card">
              <h4>点选诗人</h4>
              <p>点击圆点查看简介与篇目；再点同一人或中心「返回」可回到全网。</p>
              <div className="side-list" style={{ marginTop: '0.75rem' }}>
                {authors.slice(0, 12).map((a) => (
                  <button
                    key={a.name}
                    type="button"
                    className="side-card"
                    onClick={() => selectAuthor(a.name)}
                  >
                    <h4>
                      {a.name}
                      <span
                        style={{
                          marginLeft: '0.4rem',
                          color: 'var(--ink-mute)',
                          fontWeight: 400,
                          fontSize: '0.8rem',
                        }}
                      >
                        {a.era} · {counts.get(a.name)} 首
                      </span>
                    </h4>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
