#!/usr/bin/env node
/**
 * 为每首诗生成一张意象图（默认 Agnes），压成小体积 WebP，可断点续跑。
 * 画面强制无文字 / 无书法。
 *
 * Usage:
 *   AGNES_API_KEY=... node scripts/gen-imagery.mjs
 *   node scripts/gen-imagery.mjs --limit 5
 *   node scripts/gen-imagery.mjs --ids 1,2,3 --force
 *   node scripts/gen-imagery.mjs --jobs 2
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(root, 'public', 'imagery')
const TMP_DIR = join(root, 'public', 'imagery', '.tmp')
const POEMS = JSON.parse(readFileSync(join(root, 'public', 'data', 'poems.json'), 'utf8'))

// 全诗→英文场景用 OpenRouter；出图默认 Pollinations(Flux)，避开 Agnes 爱画鼎/壶
const PROVIDER = (process.env.IMAGERY_PROVIDER || 'pollinations').toLowerCase()
const MODEL = process.env.IMAGERY_MODEL || process.env.AGNES_IMAGE_MODEL || 'agnes-image-2.1-flash'
const TEXT_MODEL = process.env.AGNES_TEXT_MODEL || 'agnes-2.0-flash'
const PROMPT_DIR = join(OUT_DIR, '_prompts')
const AGNES_BASE = (process.env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com/v1').replace(/\/+$/, '')
const AGNES_KEY = process.env.AGNES_API_KEY
const OPENROUTER_API = process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY
const OR_TEXT_MODEL = process.env.IMAGERY_TEXT_MODEL || 'google/gemini-2.5-flash-lite'
const MAX_EDGE = Number(process.env.IMAGERY_MAX_EDGE || 480)
const WEBP_Q = Number(process.env.IMAGERY_WEBP_Q || 68)
// Agnes: 边长需可被 32 整除；小图节省费用与文件体积
const AGNES_SIZE = process.env.IMAGERY_AGNES_SIZE || '512x512'

function parseArgs(argv) {
  const out = { limit: 0, ids: null, force: false, jobs: PROVIDER === 'pollinations' ? 1 : 2 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--force') out.force = true
    else if (a === '--limit') out.limit = Number(argv[++i] || 0)
    else if (a === '--ids')
      out.ids = String(argv[++i] || '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter(Boolean)
    else if (a === '--jobs') out.jobs = Math.max(1, Number(argv[++i] || 2))
  }
  return out
}

function selectPoems(poems, opts) {
  let list = poems
  if (opts.ids?.length) {
    const set = new Set(opts.ids)
    list = poems.filter((p) => set.has(p.id))
  }
  if (opts.limit > 0) list = list.slice(0, opts.limit)
  return list
}



/** 超长诗控长，避免文本模型上下文爆掉。 */
function poemBody(poem) {
  const lines = poem.lines || []
  const text = lines.join('\n')
  if (text.length <= 1600) return text
  return `${lines.slice(0, 24).join('\n')}\n……\n${lines.slice(-6).join('\n')}`
}

function extractChatText(json) {
  const msg = json?.choices?.[0]?.message || {}
  let text = (msg.content || '').trim()
  if (!text && typeof msg.reasoning_content === 'string') {
    // Agnes flash 有时只往 reasoning 里写；尝试截尾部英文段落
    const r = msg.reasoning_content
    const parts = r.split(/\n\n+/).map((s) => s.trim()).filter(Boolean)
    const en = parts.filter((s) => /[A-Za-z]{20,}/.test(s) && !/thinking process|Analyze User/i.test(s))
    text = (en.at(-1) || '').trim()
  }
  return text
}

/**
 * 全诗（中文）→ 英文视觉场景 → 再拿英文去生图。
 * 直接用中文全诗喂生图模型会：1) 把字画进图 2) 叠鼎/壶静物。
 * 缓存：public/imagery/_prompts/{id}.txt
 */
async function poemToSceneEn(poem) {
  mkdirSync(PROMPT_DIR, { recursive: true })
  const cachePath = join(PROMPT_DIR, `${poem.id}.txt`)
  if (existsSync(cachePath) && !process.env.IMAGERY_REFRESH_PROMPTS) {
    return readFileSync(cachePath, 'utf8').trim()
  }

  const body = poemBody(poem)
  const system = [
    'You convert a COMPLETE Tang Chinese poem into ONE English visual brief for an illustrator.',
    'Read every line. Output English ONLY (80-140 words). Zero Chinese characters.',
    'Focus on concrete places, weather, actions, and mood in the poem — not a generic misty landscape kit.',
    'Hard ban from the brief itself: do not mention cups, bowls, jars, bottles, bronze, ding, teapot, vase, vessel, wineware, tea set.',
    'If the poem mentions wine/drinking, describe a toasting gesture or lonely revel mood WITHOUT naming or implying any handheld cup or vessel.',
    'No calligraphy, no text overlays, no seals.',
  ].join(' ')
  const user = [
    `Title (do not print on image): ${poem.title}`,
    `Author: ${poem.author}`,
    `Era: ${poem.era || ''}`,
    '',
    'FULL POEM:',
    body,
    '',
    'English scene brief:',
  ].join('\n')

  let scene = ''
  // 优先 OpenRouter 文本（稳定出英文）；失败再试 Agnes
  if (OPENROUTER_KEY) {
    const res = await fetch(`${OPENROUTER_API}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENROUTER_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: OR_TEXT_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        max_tokens: 280,
        temperature: 0.4,
      }),
    })
    if (res.ok) {
      scene = extractChatText(await res.json())
    } else {
      const t = await res.text()
      console.warn(`  · OpenRouter text ${res.status}: ${t.slice(0, 120)}`)
    }
  }

  if (scene.length < 40 && AGNES_KEY) {
    const res = await fetch(`${AGNES_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AGNES_KEY}`,
      },
      body: JSON.stringify({
        model: TEXT_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        max_tokens: 280,
        temperature: 0.4,
      }),
    })
    if (res.ok) scene = extractChatText(await res.json())
  }

  scene = scene.replace(/[\u4e00-\u9fff]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (scene.length < 40) throw new Error('scene paraphrase too short')
  writeFileSync(cachePath, scene + '\n')
  return scene
}

async function buildPrompt(poem) {
  const scene = await poemToSceneEn(poem)
  return [
    'Soft cinematic watercolor landscape keyframe, square 1:1, historical Tang China atmosphere.',
    'Illustrate ONLY this poem-specific scene:',
    '',
    scene,
    '',
    'Wide establishing shot. Natural foreground only: grass, rock, water, mist, trees, petals.',
    'People only as tiny distant silhouettes if needed.',
    'ABSOLUTELY NO Chinese characters, calligraphy, seals, letters, numbers, watermarks.',
    'ABSOLUTELY NO bronze ding, cauldron, incense burner, porcelain vase, teapot, jars, bottles, cups, bowls, wine vessels, tea sets, antique still-life.',
    'Replace any urge for Chinese antique props with more landscape and mist.',
  ].join('\n')
}

async function generateOnce(prompt, seed) {
  if (PROVIDER === 'agnes') return generateAgnes(prompt)
  if (PROVIDER === 'pollinations') return generatePollinations(prompt, seed)
  return generateOpenRouter(prompt)
}

async function generateAgnes(prompt) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 120_000)
  try {
    const res = await fetch(`${AGNES_BASE}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AGNES_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        size: AGNES_SIZE,
        extra_body: { response_format: 'url' },
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const t = await res.text()
      throw new Error(`Agnes ${res.status}: ${t.slice(0, 400)}`)
    }
    const json = await res.json()
    const item = json?.data?.[0]
    if (item?.b64_json) return Buffer.from(item.b64_json, 'base64')
    if (item?.url) {
      const img = await fetch(item.url)
      if (!img.ok) throw new Error(`Agnes download ${img.status}`)
      return Buffer.from(await img.arrayBuffer())
    }
    throw new Error('No image in Agnes response')
  } finally {
    clearTimeout(timeout)
  }
}

async function generatePollinations(prompt, seed) {
  const params = new URLSearchParams({
    width: '512',
    height: '512',
    nologo: 'true',
    model: (MODEL.includes('agnes') || MODEL.includes('gemini')) ? 'flux' : MODEL,
    seed: String(1000 + Number(seed) || 1),
    enhance: 'false',
  })
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params}`
  const res = await fetch(url, { headers: { 'User-Agent': 'tang300-imagery/1.0' } })
  if (!res.ok) {
    const t = await res.text().catch(() => '')
    throw new Error(`Pollinations ${res.status}: ${t.slice(0, 200)}`)
  }
  return Buffer.from(await res.arrayBuffer())
}

async function generateOpenRouter(prompt) {
  const res = await fetch(`${OPENROUTER_API}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      modalities: ['image', 'text'],
      stream: false,
      image_config: { aspect_ratio: '1:1', image_size: '1K' },
      provider: { require_parameters: true },
    }),
  })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(`OpenRouter ${res.status}: ${t.slice(0, 400)}`)
  }
  const json = await res.json()
  const message = json?.choices?.[0]?.message
  const url =
    message?.images?.[0]?.image_url?.url ||
    message?.images?.[0]?.image_url ||
    (Array.isArray(message?.content) ? message.content.find((p) => p?.image_url)?.image_url?.url : null)
  if (!url) throw new Error('No image in OpenRouter response')
  if (String(url).startsWith('data:image')) {
    return Buffer.from(String(url).replace(/^data:image\/[^;]+;base64,/, ''), 'base64')
  }
  const img = await fetch(url)
  if (!img.ok) throw new Error(`download ${img.status}`)
  return Buffer.from(await img.arrayBuffer())
}

function compressToWebp(srcRaw, destWebp) {
  // 缩放 + 仅抹角落红印章（不做器物擦除，避免糊成色块）
  const py = `
from PIL import Image, ImageFilter
import sys
src, dest, edge, q = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src).convert("RGB")
w, h = im.size
m = max(w, h)
if m > edge:
    s = edge / m
    im = im.resize((max(1, int(w*s)), max(1, int(h*s))), Image.Resampling.LANCZOS)
    w, h = im.size

px = im.load()
samples = [px[8,8], px[w//2,8], px[w-9,8], px[8,h//2], px[8,h-9]]
paper = tuple(sum(c[i] for c in samples)//len(samples) for i in range(3))

mask = Image.new("L", (w, h), 0)
mp = mask.load()
bands = [
    (0, 0, int(w*0.28), int(h*0.28)),
    (int(w*0.72), 0, w, int(h*0.28)),
    (0, int(h*0.72), int(w*0.28), h),
    (int(w*0.72), int(h*0.72), w, h),
]
for x0,y0,x1,y1 in bands:
    for y in range(y0, y1):
        for x in range(x0, x1):
            r,g,b = px[x,y]
            if r > 120 and r > g + 35 and r > b + 25 and (r+g+b) < 620:
                mp[x,y] = 255
            if x > w*0.85 and y > h*0.85 and r < 55 and g < 55 and b < 55:
                mp[x,y] = 255

mask = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
fill = Image.new("RGB", (w, h), paper)
im = Image.composite(fill, im, mask)
im.save(dest, "WEBP", quality=q, method=6)
`
  const r = spawnSync(
    'python3',
    ['-c', py, srcRaw, destWebp, String(MAX_EDGE), String(WEBP_Q)],
    { encoding: 'utf8' },
  )
  if (r.status !== 0) {
    throw new Error(`webp compress failed: ${r.stderr || r.stdout}`)
  }
}

async function runPool(items, concurrency, worker) {
  let idx = 0
  const runners = Array.from({ length: Math.min(concurrency, items.length || 1) }, async () => {
    while (true) {
      const i = idx++
      if (i >= items.length) break
      await worker(items[i], i)
    }
  })
  await Promise.all(runners)
}

async function withRetry(fn, times, label) {
  let last
  for (let attempt = 1; attempt <= times; attempt++) {
    try {
      return await fn()
    } catch (e) {
      last = e
      const msg = e instanceof Error ? e.message : String(e)
      const retryable =
        /429|500|502|503|504|Too Many|Queue full|overloaded|timeout|abort|ECONNRESET|fetch failed/i.test(
          msg,
        )
      if (!retryable || attempt === times) throw e
      const wait = Math.min(45000, 2500 * attempt + Math.random() * 1500)
      console.warn(`… ${label} 重试 ${attempt}/${times}，等待 ${Math.round(wait / 1000)}s`)
      await sleep(wait)
    }
  }
  throw last
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  if (PROVIDER === 'agnes' && !AGNES_KEY) {
    console.error('缺少 AGNES_API_KEY')
    process.exit(1)
  }
  if (PROVIDER === 'openrouter' && !OPENROUTER_KEY) {
    console.error('缺少 OPENROUTER_API_KEY')
    process.exit(1)
  }

  mkdirSync(OUT_DIR, { recursive: true })
  mkdirSync(TMP_DIR, { recursive: true })

  const queue = selectPoems(POEMS, args)
  console.log(
    `意象图生成：${queue.length} 首 · provider=${PROVIDER} · imageModel=${MODEL} · textModel=${OR_TEXT_MODEL} · maxEdge=${MAX_EDGE} · jobs=${args.jobs}`,
  )

  let ok = 0
  let skip = 0
  let fail = 0
  const errors = []

  await runPool(queue, args.jobs, async (poem, i) => {
    const outPath = join(OUT_DIR, `${poem.id}.webp`)
    if (!args.force && existsSync(outPath)) {
      skip++
      return
    }
    const label = `[${i + 1}/${queue.length}] #${poem.id} ${poem.title}`
    try {
      const prompt = await buildPrompt(poem)
      const bytes = await withRetry(() => generateOnce(prompt, poem.id), 4, label)
      const tmpRaw = join(TMP_DIR, `${poem.id}.bin`)
      writeFileSync(tmpRaw, bytes)
      compressToWebp(tmpRaw, outPath)
      try {
        unlinkSync(tmpRaw)
      } catch {
        /* ignore */
      }
      const kb = (readFileSync(outPath).byteLength / 1024).toFixed(1)
      ok++
      console.log(`✓ ${label} → ${kb} KB`)
      if (PROVIDER === 'pollinations') await sleep(3500)
      else if (PROVIDER === 'agnes') await sleep(400)
    } catch (e) {
      fail++
      const msg = e instanceof Error ? e.message : String(e)
      errors.push({ id: poem.id, msg })
      console.error(`✗ ${label}: ${msg.slice(0, 240)}`)
      await sleep(2000)
    }
  })

  console.log(`完成：ok=${ok} skip=${skip} fail=${fail}`)
  if (errors.length) {
    writeFileSync(join(OUT_DIR, '_errors.json'), JSON.stringify(errors, null, 2))
    console.log(`失败清单：public/imagery/_errors.json`)
  }
  process.exit(fail ? 1 : 0)
}

main()
