import type { Author, EraInfo, Metaphor, Place, Poem } from '../types/poem'
import authors from './bundled/authors.json'
import eras from './bundled/eras.json'
import metaphors from './bundled/metaphors.json'
import places from './bundled/places.json'
import poems from './bundled/poems.json'

export type AppData = {
  poems: Poem[]
  authors: Author[]
  metaphors: Metaphor[]
  eras: EraInfo[]
  places: Place[]
}

/** 数据已打进包，本地单文件无需 fetch */
export function loadAppData(): AppData {
  return {
    poems: poems as Poem[],
    authors: authors as Author[],
    metaphors: metaphors as Metaphor[],
    eras: eras as EraInfo[],
    places: places as Place[],
  }
}
