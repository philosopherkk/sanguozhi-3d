/**
 * 預渲染靜態 SEO 時代頁面與站點地圖（npm run build:seo）。
 *
 * 網站主體是單頁應用，爬蟲看不見各時代內容；本腳本在 vite build 之後
 * 向 dist/ 補一組純靜態頁面（零 JS、全部正體中文書面語）：
 *
 *   dist/era/index.html        時代總覽（連去 109 個時代頁）
 *   dist/era/<時代id>/index.html × 109
 *   dist/sitemap.xml           220 條 <url>：
 *                              / ＋ /era/ ＋ 109 時代頁 ＋ 109 條互動網址
 *                              （/?c=<國家>&e=<時代>，直入應用對應槽位）
 *
 * 時代目錄鏡像 src/lib/dailyQuiz.ts 的 ERA_CATALOG（同一份純資料表，
 * 與 src/state/TopicContext.tsx 的 109 槽一致）；各時代的事件數與範例
 * 事件讀 public/search-index.json（build:search 的產物，屬可重現輸出、
 * 不入庫），檔不存在時只寫骨架、不報錯。
 *
 * dist/ 已列入 .gitignore，本腳本對倉庫零污染。
 * SITE_ORIGIN 用 Vercel 正式網域（應用本體由 Vercel 以根路徑部署）。
 *
 * 注意：public/sitemap.xml（32 條、開發模式用）會先被 vite 複製進 dist，
 * 本腳本其後以 148 條版本覆蓋 dist/sitemap.xml——建置順序保證以本腳本為準；
 * 倉內那支不動，避免建置輸出弄髒工作區。robots.txt 沿用 public/ 的版本。
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { ERA_CATALOG, type CatalogEra } from '../src/lib/dailyQuiz.ts'

const REPO = resolve(import.meta.dirname, '..')
const DIST = join(REPO, 'dist')
const ERA_DIR = join(DIST, 'era')
const INDEX_JSON = join(REPO, 'public', 'search-index.json')

const SITE_ORIGIN = 'https://historyfirst.vercel.app'

/** 每頁列出的範例事件上限（依年份排序）。 */
const SAMPLE_MAX = 12

interface IndexItem {
  id?: string
  k: string
  t: string
  e: string
  y: number
  n: string
}

interface EraStats {
  count: number
  samples: IndexItem[]
}

/** 讀搜尋索引，統計各時代的事件數與範例（檔不存在回空表）。 */
function loadEraStats(): Map<string, EraStats> {
  const stats = new Map<string, EraStats>()
  if (!existsSync(INDEX_JSON)) return stats
  let parsed: { items?: IndexItem[] }
  try {
    parsed = JSON.parse(readFileSync(INDEX_JSON, 'utf8')) as {
      items?: IndexItem[]
    }
  } catch {
    return stats
  }
  const items = Array.isArray(parsed.items) ? parsed.items : []
  for (const it of items) {
    if (it.k !== 'ev') continue
    const entry = stats.get(it.e) ?? { count: 0, samples: [] }
    entry.count += 1
    entry.samples.push(it)
    stats.set(it.e, entry)
  }
  for (const entry of stats.values()) {
    entry.samples.sort((a, b) => a.y - b.y)
    entry.samples = entry.samples.slice(0, SAMPLE_MAX)
  }
  return stats
}

/** 年份顯示：西元前寫「前100年」，與站內一致。 */
function yearLabel(year: number): string {
  return year < 0 ? `前${-year}年` : `${year}年`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function pageShell(opts: {
  title: string
  description: string
  canonical: string
  body: string
  jsonLd?: Record<string, unknown>
}): string {
  const ldTag = opts.jsonLd
    ? `\n<script type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c')}</script>`
    : ''
  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(opts.title)}</title>
<meta name="description" content="${escapeHtml(opts.description)}" />
<link rel="canonical" href="${escapeHtml(opts.canonical)}" />
<meta property="og:title" content="${escapeHtml(opts.title)}" />
<meta property="og:description" content="${escapeHtml(opts.description)}" />
<meta property="og:type" content="website" />${ldTag}
<style>
:root { color-scheme: light dark; }
body {
  margin: 0 auto;
  padding: 2rem 1rem 4rem;
  max-width: 46rem;
  font-family: 'Noto Serif TC', 'Songti TC', serif;
  line-height: 1.8;
  color: #2a2620;
  background: #f7f3ea;
}
h1 { font-size: 1.6rem; margin-bottom: 0.2rem; }
h2 { font-size: 1.15rem; margin-top: 2rem; }
a { color: #7a5c2e; }
.range { color: #6d6455; }
ul { padding-left: 1.2rem; }
li { margin: 0.3rem 0; }
.back { display: inline-block; margin-top: 2rem; }
footer { margin-top: 3rem; font-size: 0.85rem; color: #6d6455; }
@media (prefers-color-scheme: dark) {
  body { color: #e8e0d0; background: #141914; }
  a { color: #c4a574; }
  .range, footer { color: #a89f8c; }
}
</style>
</head>
<body>
${opts.body}
<footer><a href="/">歷史回顧</a>——以正史為本的東亞時代年表。</footer>
</body>
</html>
`
}

/** 單頁：一個時代的靜態介紹。 */
function eraPageHtml(
  countryLabel: string,
  era: CatalogEra,
  stats: EraStats | undefined,
): string {
  const canonical = `${SITE_ORIGIN}/era/${era.id}/`
  const cid = encodeURIComponent(countryIdOf(era))
  const appUrl = escapeHtml(`/?c=${cid}&e=${era.id}`)
  const description = `${countryLabel}·${era.label}（${era.range}）的逐年大事年表：正史疆域、勢力與人物對照，共收 ${stats?.count ?? 0} 件大事。`
  const samples =
    stats && stats.samples.length > 0
      ? `<h2>範例大事</h2>
<ul>
${stats.samples
  .map((it) => {
    const evPart = it.id ? `&ev=${encodeURIComponent(it.id)}` : ''
    const href = escapeHtml(`/?c=${cid}&e=${era.id}&y=${it.y}${evPart}`)
    return `  <li><a href="${href}">${yearLabel(it.y)}　${escapeHtml(it.n)}</a></li>`
  })
  .join('\n')}
</ul>`
      : ''
  const body = `<main>
<h1>${escapeHtml(countryLabel)}·${escapeHtml(era.label)}</h1>
<p class="range">${escapeHtml(era.range)}　收錄大事 ${stats?.count ?? 0} 件</p>
<p>本頁為${escapeHtml(countryLabel)}「${escapeHtml(era.label)}」時代的靜態導覽。開啟互動年表，可逐年查看正史疆域、勢力消長、關鍵人物與行軍路徑。</p>
${samples}
<p><a href="${appUrl}">開啟互動年表：${escapeHtml(countryLabel)}·${escapeHtml(era.label)}</a></p>
<p><a href="/era/">全部時代</a></p>
</main>`
  return pageShell({
    title: `${countryLabel}·${era.label}（${era.range}）年表——歷史回顧`,
    description,
    canonical,
    body,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: `${countryLabel}·${era.label}（${era.range}）年表`,
      description,
      inLanguage: 'zh-Hant',
      url: canonical,
      isPartOf: {
        '@type': 'WebSite',
        name: '歷史回顧',
        url: `${SITE_ORIGIN}/`,
      },
    },
  })
}

/** 由 ERA_CATALOG 反查時代所屬國家 id（槽位 id 全站唯一）。 */
function countryIdOf(era: CatalogEra): string {
  for (const country of ERA_CATALOG) {
    if (country.eras.some((e) => e.id === era.id)) return country.id
  }
  return ''
}

/** 總覽頁：109 個時代分組列表。 */
function eraIndexHtml(): string {
  const sections = ERA_CATALOG.map((country) => {
    const items = country.eras
      .map(
        (era) =>
          `    <li><a href="/era/${era.id}/">${escapeHtml(era.label)}</a>（${escapeHtml(era.range)}）</li>`,
      )
      .join('\n')
    return `  <h2>${escapeHtml(country.label)}（${country.eras.length} 個時代）</h2>
  <ul>
${items}
  </ul>`
  }).join('\n')
  const total = ERA_CATALOG.reduce((sum, c) => sum + c.eras.length, 0)
  const body = `<main>
<h1>全部時代（${total}）</h1>
<p>歷史回顧收錄中國、日本、韓國、泰國、越南、馬來西亞六軌、共 ${total} 個時代的逐年大事年表。選一個時代開始：</p>
${sections}
</main>`
  const description = `六軌共 ${total} 個時代的正史疆域與人物年表總覽。`
  const canonical = `${SITE_ORIGIN}/era/`
  return pageShell({
    title: '全部時代年表——歷史回顧',
    description,
    canonical,
    body,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: '全部時代年表——歷史回顧',
      description,
      inLanguage: 'zh-Hant',
      url: canonical,
    },
  })
}

/** 站點地圖：/ ＋ /era/ ＋ 73 時代頁 ＋ 73 條互動網址 ＝ 148 條。 */
function sitemapXml(): string {
  const urls: string[] = [`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/era/`]
  const interactive: string[] = []
  for (const country of ERA_CATALOG) {
    for (const era of country.eras) {
      urls.push(`${SITE_ORIGIN}/era/${era.id}/`)
      // XML 內 & 要寫成 &amp;（與 public/sitemap.xml 同一口徑）。
      interactive.push(
        `${SITE_ORIGIN}/?c=${encodeURIComponent(country.id)}&amp;e=${era.id}`,
      )
    }
  }
  const entries = [...urls, ...interactive]
    .map((loc) => `  <url><loc>${loc}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`
}

function main(): void {
  const total = ERA_CATALOG.reduce((sum, c) => sum + c.eras.length, 0)
  if (total !== 109) {
    throw new Error(`時代目錄應為 109 槽，實得 ${total}——請同步 TopicContext`)
  }
  const stats = loadEraStats()
  mkdirSync(ERA_DIR, { recursive: true })
  writeFileSync(join(ERA_DIR, 'index.html'), eraIndexHtml(), 'utf8')
  let pages = 0
  for (const country of ERA_CATALOG) {
    for (const era of country.eras) {
      mkdirSync(join(ERA_DIR, era.id), { recursive: true })
      writeFileSync(
        join(ERA_DIR, era.id, 'index.html'),
        eraPageHtml(country.label, era, stats.get(era.id)),
        'utf8',
      )
      pages += 1
    }
  }
  const xml = sitemapXml()
  writeFileSync(join(DIST, 'sitemap.xml'), xml, 'utf8')
  const urlCount = (xml.match(/<url>/g) ?? []).length
  process.stdout.write(
    `build:seo — 時代頁 ${pages} ＋ 總覽 1；sitemap <url> ${urlCount} 條\n`,
  )
  if (urlCount !== 220) {
    throw new Error(`sitemap 應為 220 條 <url>，實得 ${urlCount}`)
  }
}

main()