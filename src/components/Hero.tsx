import { useFilters } from '../store/useFilters'

export function Hero() {
  const { start } = useFilters()

  return (
    <section className="hero" aria-label="首页">
      <div className="hero-bg" aria-hidden />
      <div className="hero-inner">
        <div className="hero-seal">蘅塘退士本</div>
        <h1 className="hero-brand">唐诗三百首</h1>
        <p className="hero-tag">五条线索，一张全景</p>
        <div className="hero-ctas">
          <button type="button" className="btn" onClick={() => start('exam')}>
            进入
          </button>
        </div>
      </div>
    </section>
  )
}
