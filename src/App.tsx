import { Hero } from './components/Hero'
import { Shell } from './components/Shell'
import { loadAppData } from './data/load'
import { FilterProvider } from './store/filters'
import { useFilters } from './store/useFilters'

const data = loadAppData()

function AppBody() {
  const { started } = useFilters()
  if (!started) return <Hero />
  return <Shell data={data} />
}

export default function App() {
  return (
    <FilterProvider>
      <div className="app">
        <AppBody />
      </div>
    </FilterProvider>
  )
}
