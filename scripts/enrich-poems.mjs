#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))

const raw = readJson('data/raw/300.json')
const authorEras = readJson('data/author-eras.json')
const authorBios = readJson('data/author-bios.json')
const metaphors = readJson('data/metaphors.json')
const eras = readJson('data/eras.json')
const overrides = readJson('data/overrides/deep.json')
const authorYears = readJson('data/author-years.json')
const places = readJson('data/places.json')
const placeOverrides = readJson('data/place-overrides.json')

const PLACE_RULES = [
  { id: 'changan', keys: ['长安', '京华', '渭城', '灞陵', '灞桥', '慈恩'] },
  { id: 'luoyang', keys: ['洛阳', '洛城'] },
  { id: 'jinling', keys: ['金陵', '建康', '石头城'] },
  { id: 'yangzhou', keys: ['扬州', '广陵'] },
  { id: 'suzhou', keys: ['苏州', '姑苏', '寒山寺', '枫桥'] },
  { id: 'hangzhou', keys: ['杭州', '钱塘', '西湖', '建德'] },
  { id: 'xuanzhou', keys: ['宣城', '宣州', '敬亭'] },
  { id: 'chuzhou', keys: ['滁州', '西涧'] },
  { id: 'xunyang', keys: ['浔阳', '江州', '湓浦'] },
  { id: 'wuchang', keys: ['黄鹤楼', '武昌', '夏口', '鹦鹉洲'] },
  { id: 'dongting', keys: ['洞庭', '岳阳', '君山'] },
  { id: 'jingmen', keys: ['荆门', '江陵', '楚江'] },
  { id: 'chengdu', keys: ['成都', '锦城', '浣花', '草堂', '剑外'] },
  { id: 'kuizhou', keys: ['夔州', '白帝', '瞿塘', '三峡', '巫峡'] },
  { id: 'baishandi', keys: ['白帝城'] },
  { id: 'leshan', keys: ['峨眉', '青城'] },
  { id: 'lushan', keys: ['庐山', '匡庐'] },
  { id: 'zhongnan', keys: ['终南', '南山'] },
  { id: 'weicheng', keys: ['渭城', '阳关'] },
  { id: 'lantian', keys: ['蓝田', '辋川', '鹿柴', '竹里馆'] },
  { id: 'taishan', keys: ['泰山', '岱宗'] },
  { id: 'youzhou', keys: ['幽州', '蓟北'] },
  { id: 'yumen', keys: ['玉门', '阳关', '楼兰', '阴山'] },
  { id: 'liangzhou', keys: ['凉州'] },
  { id: 'luntai', keys: ['轮台', '安西', '北庭'] },
  { id: 'shouxiang', keys: ['受降城', '回乐峰'] },
  { id: 'yinshan', keys: ['阴山'] },
  { id: 'qinhuai', keys: ['秦淮'] },
  { id: 'bashan', keys: ['巴山', '巴东'] },
  { id: 'xiangyang', keys: ['襄阳', '岘山'] },
  { id: 'jiangnan_generic', keys: ['江南'] },
  { id: 'saibei_generic', keys: ['塞上', '塞外', '边塞', '征戍', '胡马'] },
]

function detectPlaces(title, contents) {
  const blob = title + '\n' + contents
  const hits = []
  for (const rule of PLACE_RULES) {
    if (rule.keys.some((k) => blob.includes(k))) hits.push(rule.id)
  }
  return [...new Set(hits)].slice(0, 3)
}

const ERA_DEFAULT_SPAN = {
  初唐: [640, 700],
  盛唐: [713, 765],
  中唐: [766, 835],
  晚唐: [836, 907],
}

/** 少数名篇可考年（创作年或公认编年） */
const POEM_YEAR_OVERRIDES = {
  8: 736, // 望岳
  46: 696, // 登幽州台歌
  92: 671, // 送杜少府之任蜀州
  97: 722, // 次北固山下
  106: 757, // 春望
  152: 801, // 赋得古原草送别
  170: 734, // 黄鹤楼
  185: 763, // 闻官军收河南河北
  186: 767, // 登高
  263: 717, // 九月九日忆山东兄弟
  270: 749, // 逢入京使
  271: 770, // 江南逢李龟年
  273: 756, // 枫桥夜泊
  290: 840, // 赤壁
  291: 833, // 泊秦淮
  298: 851, // 夜雨寄北
}

function authorActiveSpan(author, era) {
  const known = authorYears[author]
  if (known) {
    const start = Math.min(known.born + 22, known.died - 5)
    const end = Math.max(start + 1, known.died - 1)
    return [start, end]
  }
  return ERA_DEFAULT_SPAN[era] || [720, 780]
}

const THEME_RULES = [
  { theme: '送别', keys: ['送', '别', '离', '钱', '饯'] },
  { theme: '思乡', keys: ['乡', '故园', '归', '家书', '客'] },
  { theme: '边塞', keys: ['塞', '胡', '征', '关', '楼兰', '战', '单于', '羯'] },
  { theme: '山水', keys: ['山', '水', '江', '湖', '溪', '泉', '峰'] },
  { theme: '田园', keys: ['田', '村', '农', '桑', '圃', '篱'] },
  { theme: '怀古', keys: ['古', '汉', '秦', '吴', '楚', '故宫', '兴亡'] },
  { theme: '闺怨', keys: ['闺', '妾', '啼妆', '夫婿', '金闺'] },
  { theme: '友情', keys: ['友', '故人', '知己', '君'] },
  { theme: '抒怀', keys: ['愁', '悲', '恨', '独', '寂'] },
  { theme: '咏史', keys: ['史', '朝', '帝', '王孙', '旧苑'] },
]

const FOCUS_BY_FORM = {
  五言绝句: ['意境', '名句理解'],
  七言绝句: ['名句默写', '章眼'],
  五言律诗: ['对仗', '情景关系'],
  七言律诗: ['对仗', '沉郁/兴感'],
  五言古诗: ['章法', '情感脉络'],
  七言古诗: ['气势', '铺陈'],
  五言乐府: ['乐府题意', '叙事'],
  七言乐府: ['乐府题意', '讽喻/豪情'],
}

const FAMOUS_L2 = new Set([
  6, 9, 10, 53, 54, 55, 56, 57, 61, 63, 64, 71, 72, 75, 79, 80, 85, 86, 87, 88,
  95, 102, 105, 109, 110, 113, 114, 116, 123, 124, 152, 183, 185, 186, 190, 224,
  225, 227, 231, 232, 261, 263, 264, 265, 267, 270, 271, 272, 273, 279, 290, 291,
  298, 311, 315, 316, 320,
])

function detectMetaphors(text) {
  const hits = []
  for (const m of metaphors) {
    if (m.keywords.some((k) => text.includes(k))) hits.push(m.id)
  }
  return hits.slice(0, 5)
}

function detectThemes(title, text) {
  const blob = title + text
  const hits = []
  for (const rule of THEME_RULES) {
    if (rule.keys.some((k) => blob.includes(k))) hits.push(rule.theme)
  }
  if (!hits.length) hits.push('抒怀')
  return [...new Set(hits)].slice(0, 3)
}

function defaultBackground(poem, era) {
  const formHint =
    poem.type.includes('乐府')
      ? '沿用乐府旧题或新题，宜从题意与叙事入手。'
      : poem.type.includes('绝句')
        ? '短章贵精，宜抓诗眼与末句收束。'
        : poem.type.includes('律诗')
          ? '留意中间两联对仗与情景布置。'
          : '古体较自由，宜把握章法起伏与情感主线。'
  return `${poem.author}所作，属${era}${poem.type}。《唐诗三百首》第 ${poem.id} 首。${formHint}`
}

function defaultExam(poem, themes, metaphorsHit, level) {
  const formFocus = FOCUS_BY_FORM[poem.type] || ['文本理解']
  const focus = [...formFocus]
  if (themes.includes('边塞')) focus.unshift('边塞意象')
  if (themes.includes('送别')) focus.unshift('送别主题')
  if (metaphorsHit.includes('月')) focus.push('意象：月')
  const uniqueFocus = [...new Set(focus)].slice(0, 3)

  const metaphorNote = metaphorsHit.length
    ? `留意意象：${metaphorsHit.slice(0, 2).join('、')}。`
    : ''
  const themeNote = themes.length ? `主题可归为「${themes[0]}」。` : ''

  let tip
  if (level === 0) {
    tip = `辑录备查：辨认体裁「${poem.type}」，结合作者${poem.author}知人论世。${themeNote}`
  } else if (level === 1) {
    tip = `拓展了解：抓${uniqueFocus[0]}；${themeNote}${metaphorNote}用一两句话概括情感即可。`
  } else {
    tip = `常见赏析向：从${uniqueFocus.join('、')}切入；${themeNote}${metaphorNote}`
  }

  return { level, focus: uniqueFocus, tip }
}

function inferLevel(id, form, textLen) {
  if (overrides[String(id)]?.exam?.level != null) return overrides[String(id)].exam.level
  if (FAMOUS_L2.has(id)) return 2
  if (textLen > 400 || form.includes('乐府') && textLen > 200) return 0
  return 1
}

function relatedIds(poem, all) {
  const sameAuthor = all
    .filter((p) => p.author === poem.author && p.id !== poem.id)
    .slice(0, 2)
    .map((p) => p.id)
  const sameTheme = all
    .filter(
      (p) =>
        p.id !== poem.id &&
        p.themes.some((t) => poem.themes.includes(t)) &&
        !sameAuthor.includes(p.id),
    )
    .slice(0, 2)
    .map((p) => p.id)
  return [...new Set([...sameAuthor, ...sameTheme])].slice(0, 4)
}

const poems = raw.map((rawPoem) => {
  const text = rawPoem.contents.replace(/\n/g, '')
  const lines = rawPoem.contents.split('\n').filter(Boolean)
  const era = authorEras[rawPoem.author] || '盛唐'
  const ov = overrides[String(rawPoem.id)] || {}
  const metaphorsHit = ov.metaphors ?? detectMetaphors(rawPoem.contents)
  const themes = ov.themes ?? detectThemes(rawPoem.title, text)
  const level = inferLevel(rawPoem.id, rawPoem.type, text.length)
  const exam = ov.exam ?? defaultExam(rawPoem, themes, metaphorsHit, level)
  if (!exam.mustQuotes && exam.level >= 2 && lines.length >= 2) {
    exam.mustQuotes = [lines.slice(0, 2).join('')]
  }

  const placeIds =
    placeOverrides[String(rawPoem.id)] ??
    detectPlaces(rawPoem.title, rawPoem.contents)
  const placesFinal = placeIds.length ? placeIds : ['unknown']

  return {
    id: rawPoem.id,
    title: rawPoem.title,
    author: rawPoem.author,
    form: rawPoem.type,
    era,
    lines,
    themes,
    metaphors: metaphorsHit,
    places: placesFinal,
    background: ov.background ?? defaultBackground(rawPoem, era),
    exam: {
      level: exam.level,
      focus: exam.focus,
      tip: exam.tip,
      ...(exam.mustQuotes?.length ? { mustQuotes: exam.mustQuotes } : {}),
    },
    relatedIds: [],
  }
})

for (const p of poems) {
  p.relatedIds = relatedIds(p, poems)
}

// 按作者活跃期展开年份，使同作者多首诗在时间轴上错开、可辨先后
const byAuthor = new Map()
for (const p of poems) {
  if (!byAuthor.has(p.author)) byAuthor.set(p.author, [])
  byAuthor.get(p.author).push(p)
}
for (const [author, list] of byAuthor) {
  list.sort((a, b) => a.id - b.id)
  const [start, end] = authorActiveSpan(author, list[0].era)
  const span = Math.max(end - start, list.length)
  list.forEach((p, i) => {
    const override = POEM_YEAR_OVERRIDES[p.id]
    const t = list.length === 1 ? 0.5 : i / (list.length - 1)
    const approx = override ?? Math.round(start + t * span)
    p.yearApprox = Math.min(910, Math.max(618, approx))
    p.yearLabel = `约 ${p.yearApprox}`
  })
}

// Assertions
const errors = []
for (const p of poems) {
  if (!p.background?.trim()) errors.push(`#${p.id} missing background`)
  if (!p.exam?.tip?.trim()) errors.push(`#${p.id} missing exam.tip`)
  if (!p.exam?.focus?.length) errors.push(`#${p.id} missing exam.focus`)
  if (![0, 1, 2, 3].includes(p.exam.level)) errors.push(`#${p.id} bad exam.level`)
  if (!p.yearApprox) errors.push(`#${p.id} missing yearApprox`)
}
if (errors.length) {
  console.error('Validation failed:\n' + errors.slice(0, 20).join('\n'))
  process.exit(1)
}

const authorCount = new Map()
for (const p of poems) authorCount.set(p.author, (authorCount.get(p.author) || 0) + 1)

const authors = [...authorCount.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
  .map(([name, count]) => {
    const years = authorYears[name]
    return {
      name,
      era: authorEras[name] || '盛唐',
      count,
      bio: authorBios[name] || `${name}，唐代诗人，本集收录 ${count} 首，宜结合时代与体裁知人论世。`,
      ...(years
        ? { born: years.born, died: years.died, yearSpan: `${years.born}–${years.died}` }
        : {}),
    }
  })

const pretty = (obj) => JSON.stringify(obj, null, 2)
const compact = (obj) => JSON.stringify(obj)

mkdirSync(join(root, 'public/data'), { recursive: true })
mkdirSync(join(root, 'src/data/bundled'), { recursive: true })

for (const [name, value] of [
  ['poems', poems],
  ['authors', authors],
  ['metaphors', metaphors],
  ['eras', eras],
  ['places', places],
]) {
  writeFileSync(join(root, `public/data/${name}.json`), pretty(value))
  writeFileSync(join(root, `src/data/bundled/${name}.json`), compact(value))
}

const located = poems.filter((p) => !p.places.includes('unknown') || p.places.length > 1).length
const withKnown = poems.filter((p) => p.places.some((id) => id !== 'unknown')).length
console.log(`Places: ${withKnown} poems with known site, ${places.length} place nodes`)

const levelCount = { 0: 0, 1: 0, 2: 0, 3: 0 }
for (const p of poems) levelCount[p.exam.level]++
console.log(`Enriched ${poems.length} poems`)
console.log('Exam levels:', levelCount)
console.log(`Authors: ${authors.length}`)
console.log('Wrote public/data/* and src/data/bundled/*')
