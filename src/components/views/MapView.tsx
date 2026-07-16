import { useMemo, useState } from 'react'
import tangOutline from '../../data/bundled/tang-outline.json'
import type { AppData } from '../../data/load'
import { useFilters } from '../../store/useFilters'
import { filterPoems } from '../../utils/search'

type Ring = [number, number][]

function getOutlineRings(): Ring[] {
  const geom = tangOutline.features[0]?.geometry as
    | { type: string; coordinates: number[][][] | number[][][][] }
    | undefined
  if (!geom) return []
  if (geom.type === 'Polygon') return geom.coordinates as unknown as Ring[]
  if (geom.type === 'MultiPolygon') {
    return (geom.coordinates as unknown as Ring[][]).map((poly) => poly[0]).filter(Boolean)
  }
  return []
}

function ringsToPath(
  rings: Ring[],
  project: (lon: number, lat: number) => { x: number; y: number },
) {
  return rings
    .map((ring) => {
      return ring
        .map(([lon, lat], i) => {
          const { x, y } = project(lon, lat)
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')
        .concat(' Z')
    })
    .join(' ')
}

export function MapView({ data }: { data: AppData }) {
  const { setSelectedId, setPlaces, filters } = useFilters()
  const [focus, setFocus] = useState<string | null>(filters.places[0] ?? null)

  const pool = useMemo(
    () => filterPoems(data.poems, filters, { ignorePlaces: true }),
    [data.poems, filters],
  )

  const placeById = useMemo(
    () => new Map(data.places.map((p) => [p.id, p])),
    [data.places],
  )

  const stats = useMemo(() => {
    const m = new Map<string, number>()
    for (const poem of pool) {
      for (const id of poem.places ?? []) {
        if (id === 'unknown') continue
        m.set(id, (m.get(id) || 0) + 1)
      }
    }
    return [...m.entries()]
      .map(([id, count]) => ({ place: placeById.get(id)!, count }))
      .filter((x) => x.place)
      .sort((a, b) => b.count - a.count)
  }, [pool, placeById])

  const unknownCount = pool.filter((p) => (p.places ?? []).includes('unknown')).length

  const w = 720
  const h = 480
  const pad = 28

  const bounds = useMemo(() => {
    const bb = (tangOutline as { bbox?: number[] }).bbox
    let minLon = bb?.[0] ?? 100
    let minLat = bb?.[1] ?? 16
    let maxLon = bb?.[2] ?? 126
    let maxLat = bb?.[3] ?? 43
    // 纳入诗歌地点（含西域边塞），避免圆点落在疆域示意外看不见
    for (const { place } of stats) {
      minLon = Math.min(minLon, place.lon)
      maxLon = Math.max(maxLon, place.lon)
      minLat = Math.min(minLat, place.lat)
      maxLat = Math.max(maxLat, place.lat)
    }
    // 略留边
    const lonPad = (maxLon - minLon) * 0.06
    const latPad = (maxLat - minLat) * 0.06
    return {
      minLon: minLon - lonPad,
      maxLon: maxLon + lonPad,
      minLat: minLat - latPad,
      maxLat: maxLat + latPad,
    }
  }, [stats])

  const project = (lon: number, lat: number) => {
    const x = pad + ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * (w - pad * 2)
    const y = pad + ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * (h - pad * 2)
    return { x, y }
  }

  const outlinePath = useMemo(() => ringsToPath(getOutlineRings(), project), [bounds])

  const focusPlace = focus ? placeById.get(focus) : null
  const focusPoems = focus
    ? pool.filter((p) => (p.places ?? []).includes(focus)).slice(0, 40)
    : []

  function selectPlace(id: string) {
    if (focus === id) {
      setFocus(null)
      setPlaces([])
      return
    }
    setFocus(id)
    setPlaces([id])
  }

  function clearPlace() {
    setFocus(null)
    setPlaces([])
  }

  const regionLabels = [
    { name: '关中', lon: 108.9, lat: 34.3 },
    { name: '江南', lon: 120.0, lat: 30.8 },
    { name: '巴蜀', lon: 104.5, lat: 30.5 },
    { name: '边塞', lon: 98.0, lat: 40.0 },
    { name: '荆楚', lon: 113.5, lat: 30.2 },
  ]

  return (
    <div className="view-panel">
      <div className="view-head">
        <h2>地图</h2>
        <span className="meta">
          唐疆域底图 · {stats.length} 处地点 · {pool.length - unknownCount} 首可定位
        </span>
      </div>
      <p className="era-fine-note">
        底图取自唐代疆域数据（简化）。圆点为诗歌写作/相关地点；点选查看篇目，再点或「返回全图」取消。
      </p>
      {(focus || filters.places.length > 0) && (
        <div className="era-hint">
          {focusPlace ? `正在看：${focusPlace.name}` : `已筛选地点`}
          <button type="button" className="chip on" onClick={clearPlace}>
            返回全图
          </button>
        </div>
      )}

      <div className="map-layout">
        <div className="graph-wrap map-canvas">
          <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="唐代疆域与诗歌地点图">
            <defs>
              <linearGradient id="mapWash" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgba(61,92,74,0.1)" />
                <stop offset="100%" stopColor="rgba(179,58,45,0.07)" />
              </linearGradient>
              <filter id="landShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="1" stdDeviation="2" floodOpacity="0.12" />
              </filter>
            </defs>
            <rect x="0" y="0" width={w} height={h} fill="url(#mapWash)" />

            {/* 唐代主疆（东都一截的 historical-basemaps 国界；西域诗歌点仍按经纬标出） */}
            <path
              d={outlinePath}
              fill="rgba(255,255,255,0.55)"
              stroke="rgba(26,24,20,0.45)"
              strokeWidth="1.6"
              filter="url(#landShadow)"
            />
            <path
              d={outlinePath}
              fill="none"
              stroke="rgba(179,58,45,0.35)"
              strokeWidth="1"
              strokeDasharray="4 3"
            />

            {regionLabels.map((r) => {
              const { x, y } = project(r.lon, r.lat)
              return (
                <text
                  key={r.name}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  className="node-label"
                  style={{ fill: 'rgba(26,24,20,0.28)', fontSize: 13, letterSpacing: '0.2em' }}
                >
                  {r.name}
                </text>
              )
            })}

            <text x={16} y={22} className="node-label" style={{ fill: 'var(--ink-mute)' }}>
              唐 · 疆域示意
            </text>
            <text
              x={w - 12}
              y={h - 12}
              textAnchor="end"
              className="node-label"
              style={{ fill: 'var(--ink-mute)', fontSize: 10 }}
            >
              数据简化自 historical-basemaps
            </text>

            {stats.map(({ place, count }) => {
              const { x, y } = project(place.lon, place.lat)
              const r = 6 + Math.sqrt(count) * 3.2
              const on = focus === place.id
              const dim = focus && !on
              const outsideCore =
                place.lon < ((tangOutline as { bbox?: number[] }).bbox?.[0] ?? 102) - 0.5
              return (
                <g
                  key={place.id}
                  style={{ cursor: 'pointer' }}
                  opacity={dim ? 0.28 : 1}
                  onClick={() => selectPlace(place.id)}
                >
                  {outsideCore ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={r + 4}
                      fill="none"
                      stroke="rgba(179,58,45,0.35)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  ) : null}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={on ? '#b33a2d' : '#3d5c4a'}
                    stroke="#e8e2d6"
                    strokeWidth="1.5"
                  />
                  <text
                    x={x}
                    y={y + r + 12}
                    textAnchor="middle"
                    className="node-label"
                    style={{ fontSize: 11 }}
                  >
                    {place.name}
                    {count > 1 ? `(${count})` : ''}
                  </text>
                  <title>
                    {place.name} · {place.region} · {count} 首 · {place.note}
                  </title>
                </g>
              )
            })}
          </svg>
        </div>

        <div>
          {focusPlace ? (
            <>
              <div className="side-card" style={{ marginBottom: '0.75rem' }}>
                <h4>
                  {focusPlace.name}
                  <span
                    style={{
                      marginLeft: '0.5rem',
                      color: 'var(--ink-mute)',
                      fontSize: '0.85rem',
                    }}
                  >
                    {focusPlace.region}
                  </span>
                </h4>
                <p>{focusPlace.note}</p>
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
                      {p.title}
                      <span
                        style={{
                          marginLeft: '0.4rem',
                          color: 'var(--ink-mute)',
                          fontWeight: 400,
                          fontSize: '0.8rem',
                        }}
                      >
                        {p.author} · {p.yearLabel}
                      </span>
                    </h4>
                    <p>{p.exam.tip}</p>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="side-card">
              <h4>地点榜</h4>
              <p>底图为唐代疆域简化轮廓；边塞地点若在主轮廓西侧，以虚线圈标出。</p>
              <div className="side-list" style={{ marginTop: '0.75rem' }}>
                {stats.slice(0, 16).map(({ place, count }) => (
                  <button
                    key={place.id}
                    type="button"
                    className="side-card"
                    onClick={() => selectPlace(place.id)}
                  >
                    <h4>
                      {place.name}
                      <span
                        style={{
                          marginLeft: '0.4rem',
                          color: 'var(--ink-mute)',
                          fontWeight: 400,
                          fontSize: '0.8rem',
                        }}
                      >
                        {place.region} · {count} 首
                      </span>
                    </h4>
                  </button>
                ))}
                {unknownCount > 0 ? (
                  <div className="side-card">
                    <h4>地点未详 · {unknownCount} 首</h4>
                    <p>可据作者行迹与时代轴继续推断。</p>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
