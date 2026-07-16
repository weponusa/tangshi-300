import { useMemo, useRef, useState } from 'react'
import type { AppData } from '../../data/load'
import type { Poem } from '../../types/poem'
import { useFilters } from '../../store/useFilters'
import { filterPoems } from '../../utils/search'

const YEAR_MIN = 618
const YEAR_MAX = 907
const TICKS = [620, 650, 680, 712, 740, 766, 800, 835, 870, 900]

type Mode = 'overview' | 'fine'

const ERA_BANDS = [
  { id: '初唐' as const, from: 618, to: 712, color: 'rgba(61,92,74,0.18)' },
  { id: '盛唐' as const, from: 713, to: 765, color: 'rgba(179,58,45,0.14)' },
  { id: '中唐' as const, from: 766, to: 835, color: 'rgba(61,92,74,0.12)' },
  { id: '晚唐' as const, from: 836, to: 907, color: 'rgba(26,24,20,0.1)' },
]

function yearToX(year: number, width: number) {
  return ((year - YEAR_MIN) / (YEAR_MAX - YEAR_MIN)) * width
}

function packLanes(poems: Poem[], width: number, minGap = 10) {
  const sorted = [...poems].sort((a, b) => a.yearApprox - b.yearApprox || a.id - b.id)
  const laneEnds: number[] = []
  return sorted.map((p) => {
    const x = yearToX(p.yearApprox, width)
    let lane = 0
    while (lane < laneEnds.length && x - laneEnds[lane] < minGap) lane++
    if (lane === laneEnds.length) laneEnds.push(x)
    else laneEnds[lane] = x
    return { poem: p, x, lane }
  })
}

export function EraView({ data }: { data: AppData }) {
  const { setSelectedId, toggleEra, filters, clearFilters } = useFilters()
  const [mode, setMode] = useState<Mode>('fine')
  const [hoverId, setHoverId] = useState<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const byOtherFilters = useMemo(
    () => filterPoems(data.poems, filters, { ignoreEras: true }),
    [data.poems, filters],
  )

  const chronological = useMemo(
    () =>
      [...byOtherFilters].sort(
        (a, b) => a.yearApprox - b.yearApprox || a.id - b.id,
      ),
    [byOtherFilters],
  )

  const svgW = 920
  const laneH = 18
  const packed = useMemo(() => packLanes(chronological, svgW, 9), [chronological])
  const maxLane = packed.reduce((m, d) => Math.max(m, d.lane), 0)
  const svgH = 56 + (maxLane + 1) * laneH + 24

  const eraLocked = filters.eras.length > 0
  const hoverPoem = chronological.find((p) => p.id === hoverId) ?? null

  function scrollToPoem(id: number) {
    setSelectedId(id)
    const el = listRef.current?.querySelector(`[data-poem-id="${id}"]`)
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>时代轴</h2>
        <div className="mode-switch" role="tablist" aria-label="时代轴视图">
          <button
            type="button"
            className={`chip ${mode === 'fine' ? 'on' : ''}`}
            onClick={() => setMode('fine')}
          >
            精细年表
          </button>
          <button
            type="button"
            className={`chip ${mode === 'overview' ? 'on' : ''}`}
            onClick={() => setMode('overview')}
          >
            四期分栏
          </button>
        </div>
      </div>

      {mode === 'fine' ? (
        <>
          <p className="era-fine-note">
            按诗人活动年与名篇可考年估算位置（约年）。点轴上圆点或下表任意一首，可对照精确排序。
          </p>
          <div className="timeline-ruler-wrap">
            <svg
              className="timeline-ruler"
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label="唐代精细年表"
            >
              {ERA_BANDS.map((b) => {
                const x1 = yearToX(b.from, svgW)
                const x2 = yearToX(b.to, svgW)
                return (
                  <g key={b.id}>
                    <rect
                      x={x1}
                      y={28}
                      width={Math.max(x2 - x1, 1)}
                      height={svgH - 36}
                      fill={b.color}
                    />
                    <text
                      x={(x1 + x2) / 2}
                      y={18}
                      textAnchor="middle"
                      className="node-label"
                      style={{ fill: 'var(--ink-mute)' }}
                    >
                      {b.id}
                    </text>
                  </g>
                )
              })}
              <line
                x1={0}
                y1={40}
                x2={svgW}
                y2={40}
                stroke="rgba(26,24,20,0.35)"
                strokeWidth="1.5"
              />
              {TICKS.map((y) => {
                const x = yearToX(y, svgW)
                return (
                  <g key={y}>
                    <line
                      x1={x}
                      y1={34}
                      x2={x}
                      y2={46}
                      stroke="rgba(26,24,20,0.45)"
                    />
                    <text
                      x={x}
                      y={svgH - 4}
                      textAnchor="middle"
                      className="node-label"
                      style={{ fontSize: 10, fill: 'var(--ink-mute)' }}
                    >
                      {y}
                    </text>
                  </g>
                )
              })}
              {packed.map(({ poem, x, lane }) => {
                const cy = 52 + lane * laneH
                const hot = hoverId === poem.id
                const level = poem.exam.level
                const fill =
                  level >= 3 ? '#b33a2d' : level >= 2 ? '#3d5c4a' : '#1a1814'
                return (
                  <circle
                    key={poem.id}
                    cx={x}
                    cy={cy}
                    r={hot ? 5.5 : 3.2}
                    fill={fill}
                    opacity={hot ? 1 : 0.72}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoverId(poem.id)}
                    onMouseLeave={() => setHoverId(null)}
                    onClick={() => scrollToPoem(poem.id)}
                  >
                    <title>
                      {poem.yearLabel} · {poem.title} · {poem.author}
                    </title>
                  </circle>
                )
              })}
            </svg>
            {hoverPoem ? (
              <div className="timeline-tooltip">
                <strong>
                  {hoverPoem.yearLabel} · {hoverPoem.title}
                </strong>
                <span>
                  {hoverPoem.author} · {hoverPoem.era} · {hoverPoem.form}
                </span>
              </div>
            ) : (
              <div className="timeline-tooltip muted">悬停圆点看约年与篇名</div>
            )}
          </div>

          <div className="chrono-list" ref={listRef}>
            {chronological.map((p, i) => {
              const prev = chronological[i - 1]
              const showDecade =
                !prev || Math.floor(prev.yearApprox / 10) !== Math.floor(p.yearApprox / 10)
              return (
                <div key={p.id}>
                  {showDecade ? (
                    <div className="chrono-decade">
                      {Math.floor(p.yearApprox / 10) * 10}s
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="chrono-row"
                    data-poem-id={p.id}
                    onClick={() => setSelectedId(p.id)}
                    onMouseEnter={() => setHoverId(p.id)}
                    onMouseLeave={() => setHoverId(null)}
                  >
                    <span className="chrono-year">{p.yearLabel}</span>
                    <span className="chrono-title">{p.title}</span>
                    <span className="chrono-meta">
                      {p.author} · {p.era}
                    </span>
                    <span className={`badge badge-l${p.exam.level}`}>L{p.exam.level}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <>
          {eraLocked ? (
            <div className="era-hint">
              当前筛选了 {filters.eras.join('、')}；四期诗目仍全部展示。
              <button type="button" className="chip on" onClick={clearFilters}>
                清除筛选
              </button>
            </div>
          ) : null}
          <div className="era-track">
            {data.eras.map((era) => {
              const poems = [...byOtherFilters]
                .filter((p) => p.era === era.id)
                .sort((a, b) => a.yearApprox - b.yearApprox || a.id - b.id)
              const active = filters.eras.includes(era.id)
              const dimmed = eraLocked && !active
              return (
                <div
                  key={era.id}
                  className={`era-col ${active ? 'active' : ''} ${dimmed ? 'dimmed' : ''}`}
                >
                  <h3>{era.label}</h3>
                  <div className="years">{era.years}</div>
                  <p>{era.summary}</p>
                  <button
                    type="button"
                    className={`chip ${active ? 'on' : ''}`}
                    style={{ marginBottom: '0.6rem' }}
                    onClick={() => toggleEra(era.id)}
                  >
                    {active ? '取消筛选' : `筛选${era.label}`} · {poems.length}
                  </button>
                  <div className="bubble-list">
                    {poems.slice(0, 24).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="bubble"
                        onClick={() => setSelectedId(p.id)}
                        title={`${p.yearLabel} · ${p.author}`}
                      >
                        <span className="bubble-year">{p.yearApprox}</span>
                        {p.title}
                      </button>
                    ))}
                    {poems.length > 24 ? (
                      <span className="bubble">+{poems.length - 24}</span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
