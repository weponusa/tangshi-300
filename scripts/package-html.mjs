#!/usr/bin/env node
/**
 * 产出可双击打开的单网页。
 *
 * - 保留 type="module"，用 data: URL 承载脚本（避开 </script> 截断）
 * - 默认把 public/imagery/*.webp 以 base64 打进 HTML，真正「一个文件」离线
 * - EMBED_IMAGERY=0 可关掉内嵌，改旁置 imagery/ 目录
 */
import {
  readFileSync,
  writeFileSync,
  cpSync,
  existsSync,
  readdirSync,
  mkdirSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const distHtml = join(root, 'dist/index.html')
let html = readFileSync(distHtml, 'utf8')

const favicon = readFileSync(join(root, 'public/favicon.svg'), 'utf8')
const faviconHref = `data:image/svg+xml,${encodeURIComponent(favicon)}`
html = html.replace(/href="\.\/favicon\.svg"/g, `href="${faviconHref}"`)

const scriptRe = /<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/i
const match = html.match(scriptRe)
if (!match) {
  console.error('No type=module script found. Run vite build first.')
  process.exit(1)
}

const js = match[1]
try {
  // eslint-disable-next-line no-new-func
  new Function(js)
} catch (e) {
  console.warn('Note: classic Function() parse warning:', e.message)
}

const b64 = Buffer.from(js, 'utf8').toString('base64')
html = html.replace(scriptRe, '<!-- app JS moved -->')

const embedImagery = process.env.EMBED_IMAGERY !== '0'
const imagerySrc = join(root, 'public', 'imagery')
let imageryTag = ''
let imageryCount = 0
let imageryBytes = 0

if (embedImagery && existsSync(imagerySrc)) {
  const map = {}
  for (const name of readdirSync(imagerySrc)) {
    if (!name.endsWith('.webp')) continue
    const id = name.replace(/\.webp$/, '')
    if (!/^\d+$/.test(id)) continue
    const bytes = readFileSync(join(imagerySrc, name))
    imageryBytes += bytes.length
    map[id] = `data:image/webp;base64,${bytes.toString('base64')}`
    imageryCount++
  }
  // classic script：在 module 前注入，app 读取 window.__TANG_IMAGERY__
  const json = JSON.stringify(map)
  imageryTag = `<script>window.__TANG_IMAGERY__=${json};</script>\n  `
  console.log(
    `Embedded imagery: ${imageryCount} · raw ${(imageryBytes / 1024 / 1024).toFixed(1)} MB · map ~${(
      Buffer.byteLength(json) /
      1024 /
      1024
    ).toFixed(1)} MB`,
  )
}

const tag = `${imageryTag}<script type="module" src="data:text/javascript;base64,${b64}"></script>`
if (!html.includes('</body>')) {
  console.error('</body> missing')
  process.exit(1)
}
html = html.replace('</body>', `  ${tag}\n  </body>`)

if (!html.includes('单文件离线')) {
  html = html.replace(
    '</title>',
    '</title>\n    <!-- 单文件离线：用浏览器直接打开本文件即可 -->',
  )
}

const outRoot = join(root, '唐诗三百首.html')
writeFileSync(outRoot, html)
writeFileSync(join(root, 'dist/唐诗三百首.html'), html)
writeFileSync(distHtml, html)

const mb = (Buffer.byteLength(html) / 1024 / 1024).toFixed(1)
console.log(`Packaged (~${mb} MB)`)
console.log(`  ${outRoot}`)

// 未内嵌时继续旁置 imagery/，方便调试
if (!embedImagery && existsSync(imagerySrc)) {
  const imageryDest = join(root, 'imagery')
  mkdirSync(imageryDest, { recursive: true })
  cpSync(imagerySrc, imageryDest, {
    recursive: true,
    filter: (src) => !src.includes(`${join('imagery', '.tmp')}`) && !src.endsWith('_errors.json'),
  })
  console.log(`  imagery/ synced next to HTML (EMBED_IMAGERY=0)`)
} else if (embedImagery) {
  console.log(`  imagery inlined — no external folder required`)
}
