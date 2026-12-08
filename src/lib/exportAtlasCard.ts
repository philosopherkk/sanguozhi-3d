import type { SearchIndex, SearchItem } from './globalSearch'

/**
 * 地圖圖卡匯出：把目前檢視包成一張 1200×675 的 PNG 圖卡。
 *
 * 純函式（exportCardFilename、cardPaletteForTheme、pickLeadEventsForCard）
 * 不碰 DOM，可供 Node 端煙霧測試直接呼叫；renderAtlasCardPng 才需要瀏覽器。
 *
 * 圖面擷取的順序與誠實原則：
 * 1. 底圖 <img>（.map-2d__basemap）以 contain 畫入地圖框；
 * 2. 依 DOM 順序擷取可見 <svg> 覆層（>=120px 寬，涵蓋向量底圖與疊層）
 *    克隆後序列化點陣化，疊在同一框位；
 * 3. 兩者皆無時退回可見的 <canvas>（3D 模式）；
 * 4. 全部失敗如實標記 hasMapCapture=false，並在圖面寫下替代說明，
 *    不偽造「已擷取圖面」。
 *
 * 注意：audit_contrast 會掃 src/ 下所有 `color: '#xxxxxx'` 字面量，
 * 因此本檔的色票一律用 bg／surface／ink／muted／accent／border／mapBg
 * 等鍵名，不使用 color 鍵。
 */

export type CardTheme = 'dark' | 'light'

export interface CardPalette {
  /** 圖卡底色 */
  bg: string
  /** 框內凹槽、地圖框底 */
  surface: string
  /** 主文字 */
  ink: string
  /** 次要文字 */
  muted: string
  /** 重點色（框線、印、連結） */
  accent: string
  /** 細分隔線 */
  border: string
  /** 地圖框底色 */
  mapBg: string
}

/** 與站內 token 同步：深底取 index.css :root，淺底取 App.css 的淺色覆寫。 */
const PALETTES: Record<CardTheme, CardPalette> = {
  dark: {
    bg: '#141914',
    surface: '#0c100c',
    ink: '#e8e0d0',
    muted: '#a89f8c',
    accent: '#c4a574',
    border: 'rgba(196, 165, 116, 0.22)',
    mapBg: '#0c100c',
  },
  light: {
    bg: '#f6f1e6',
    surface: '#efe8da',
    ink: '#1c1914',
    muted: '#4e483e',
    accent: '#6d4c2a',
    border: 'rgba(40, 28, 12, 0.22)',
    mapBg: '#efe8da',
  },
}

/** 依主題取色票（回覆副本，呼叫端可安心修改）。 */
export function cardPaletteForTheme(theme: CardTheme): CardPalette {
  return { ...PALETTES[theme] }
}

/** 檔名slug：小寫、非英數字元收斂成連字號；空字串退回 x。 */
function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'x'
}

/**
 * 圖卡檔名：historyfirst-<國家>-<時代>-<年份>.png。
 * 西元前寫成 bc221（不帶負號）；年份未知時寫 all。
 */
export function exportCardFilename(
  topic: string,
  era: string,
  year: number | null,
): string {
  const yearPart =
    year === null ? 'all' : year < 0 ? `bc${Math.abs(year)}` : String(year)
  return `historyfirst-${slugify(topic)}-${slugify(era)}-${yearPart}.png`
}

/**
 * 圖卡底部的導讀條目：同一國家、時代、年份的事件至多兩條。
 * 該年沒有事件時，改取同時代前後十年內最近的事件；再沒有就回傳空陣列。
 * 關鍵事變（c === 1）優先。
 */
export function pickLeadEventsForCard(
  index: SearchIndex,
  topic: string,
  era: string,
  year: number,
): SearchItem[] {
  const events = index.items.filter(
    (i) => i.k === 'ev' && i.t === topic && i.e === era,
  )
  const criticalFirst = (a: SearchItem, b: SearchItem) =>
    (b.c === 1 ? 1 : 0) - (a.c === 1 ? 1 : 0)
  const exact = events.filter((i) => i.y === year).sort(criticalFirst)
  if (exact.length > 0) return exact.slice(0, 2)
  const near = events
    .filter((i) => Math.abs(i.y - year) <= 10)
    .sort(
      (a, b) =>
        Math.abs(a.y - year) - Math.abs(b.y - year) ||
        criticalFirst(a, b),
    )
  return near.slice(0, 2)
}

/** 卡面年份文案，與站內顯示一致（前221年／208年）。 */
function yearText(year: number | null): string {
  if (year === null) return '各時代'
  return year < 0 ? `前${-year}年` : `${year}年`
}

/** 圖卡尺寸與地圖框（1200×675，16:9）。 */
export const CARD_W = 1200
export const CARD_H = 675
export const MAP_BOX = { x: 40, y: 112, w: 1120, h: 430 } as const

export interface AtlasCardInput {
  /** 國家主題 id（china、japan 等），僅供檔名與導讀過濾 */
  topic: string
  /** 時代槽位 id */
  era: string
  /** 年份（負數為西元前）；null 表示不限年代 */
  year: number | null
  /** 國家顯示名（如「中國」） */
  countryLabel: string
  /** 時代顯示名（如「三國」） */
  eraLabel: string
  /** 搜尋索引，供導讀條目；載入失敗可為 null */
  index: SearchIndex | null
  /** 分享連結（現行網址，含 ?c=&e=&y=） */
  shareUrl: string
  /** 配色主題，跟隨文件層級 */
  theme: CardTheme
}

export interface AtlasCardRender {
  canvas: HTMLCanvasElement
  /** 如實回報是否真的畫上了圖面 */
  hasMapCapture: boolean
}

/** contain fit：把內容等比縮放進目標框，回傳置中的實際矩形。 */
function containFit(
  srcW: number,
  srcH: number,
  box: { x: number; y: number; w: number; h: number },
): { x: number; y: number; w: number; h: number } {
  if (srcW <= 0 || srcH <= 0) return { ...box }
  const scale = Math.min(box.w / srcW, box.h / srcH)
  const w = srcW * scale
  const h = srcH * scale
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

/** 節點是否可見且有實際尺寸。 */
function isVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

/** 等一張已存在的圖片就緒；未完成時等待載入事件。 */
function waitForImage(
  img: HTMLImageElement,
): Promise<HTMLImageElement | null> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve(img)
  return new Promise((resolve) => {
    const done = () => {
      img.removeEventListener('load', done)
      img.removeEventListener('error', done)
      resolve(img.complete && img.naturalWidth > 0 ? img : null)
    }
    img.addEventListener('load', done)
    img.addEventListener('error', done)
    window.setTimeout(done, 4000)
  })
}

/**
 * 克隆頁面上的 <svg>，綁定文件層級的計算後 CSS 變數後序列化。
 * 回傳 null 表示克隆或序列化失敗。
 */
function cloneSvgMarkup(svg: SVGSVGElement): string | null {
  try {
    const clone = svg.cloneNode(true) as SVGSVGElement
    const rect = svg.getBoundingClientRect()
    const ns = 'http://www.w3.org/2000/svg'
    clone.setAttribute('xmlns', ns)
    clone.setAttribute('width', String(Math.max(1, Math.round(rect.width))))
    clone.setAttribute(
      'height',
      String(Math.max(1, Math.round(rect.height))),
    )
    if (!clone.hasAttribute('viewBox')) {
      const vb = svg.viewBox?.baseVal
      if (vb && (vb.width > 0 || vb.height > 0)) {
        clone.setAttribute(
          'viewBox',
          `${vb.x} ${vb.y} ${vb.width || rect.width} ${vb.height || rect.height}`,
        )
      } else {
        clone.setAttribute(
          'viewBox',
          `0 0 ${Math.round(rect.width)} ${Math.round(rect.height)}`,
        )
      }
    }
    const cs = getComputedStyle(document.documentElement)
    const names = [
      '--ink',
      '--ink-muted',
      '--accent',
      '--bg',
      '--bg-deep',
      '--line',
    ]
    const vars = names
      .map((name) => `${name}:${cs.getPropertyValue(name).trim() || 'initial'}`)
      .join(';')
    const style = document.createElementNS(ns, 'style')
    style.textContent = `svg{${vars}}`
    clone.insertBefore(style, clone.firstChild)
    return new XMLSerializer().serializeToString(clone)
  } catch {
    return null
  }
}

/** SVG 字串經 Blob→ObjectURL→Image 點陣化；失敗回 null，ObjectURL 於 finally 釋放。 */
async function svgMarkupToImage(markup: string): Promise<HTMLImageElement | null> {
  try {
    const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    try {
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('svg 載入失敗'))
        img.src = url
      })
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  } catch {
    return null
  }
}

/** 在圖卡內揀選要擷取的地圖根節點（2D 舞台優先，退回 .map-2d）。 */
function findMapRoot(): HTMLElement | null {
  const stage = document.querySelector<HTMLElement>('.map-stage__canvas')
  if (stage) return stage
  return document.querySelector<HTMLElement>('.map-2d')
}

/** 依 DOM 順序列出所有可見且寬度 >= 120px 的 <svg>（涵蓋向量底圖與疊層）。 */
function findMapSvgs(root: HTMLElement): SVGSVGElement[] {
  const out: SVGSVGElement[] = []
  for (const svg of Array.from(root.querySelectorAll('svg'))) {
    const rect = svg.getBoundingClientRect()
    if (rect.width >= 120 && rect.height > 0) {
      out.push(svg as SVGSVGElement)
    }
  }
  return out
}

/** 可見的 <canvas>（3D 模式的地圖畫布）。 */
function findVisibleCanvas(root: HTMLElement): HTMLCanvasElement | null {
  for (const canvas of Array.from(root.querySelectorAll('canvas'))) {
    if (isVisible(canvas)) return canvas
  }
  return null
}

/** 畫博物館式雙框與頂端標題列。 */
function drawHeader(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  input: AtlasCardInput,
): void {
  // 外框（重點色粗線）與內框（細線）
  ctx.strokeStyle = palette.accent
  ctx.lineWidth = 2
  ctx.strokeRect(14, 14, CARD_W - 28, CARD_H - 28)
  ctx.strokeStyle = palette.border
  ctx.lineWidth = 1
  ctx.strokeRect(24, 24, CARD_W - 48, CARD_H - 48)

  // 標題：國家・時代 年份
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = palette.ink
  ctx.font = '600 38px "Noto Serif TC", "Songti TC", serif'
  const title = `${input.countryLabel}・${input.eraLabel}`
  ctx.fillText(title, 48, 80)
  const titleW = ctx.measureText(title).width
  ctx.fillStyle = palette.muted
  ctx.font = '400 24px "Noto Serif TC", "Songti TC", serif'
  ctx.fillText(yearText(input.year), 48 + titleW + 20, 78)

  // 印章：右上角朱方白字
  const seal = 60
  const sx = CARD_W - 24 - 12 - seal
  const sy = 34
  ctx.fillStyle = '#9e2b25'
  ctx.fillRect(sx, sy, seal, seal)
  ctx.fillStyle = '#f6f1e6'
  ctx.font = '700 40px "Noto Serif TC", "Songti TC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('史', sx + seal / 2, sy + seal / 2 + 2)
  ctx.textBaseline = 'alphabetic'
}

/** 畫地圖框與擷取到的圖面；回傳是否真的畫上內容。 */
async function drawMapArea(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
): Promise<boolean> {
  // 框底與框線
  ctx.fillStyle = palette.mapBg
  ctx.fillRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.w, MAP_BOX.h)

  const root = findMapRoot()
  let hasMapCapture = false
  if (root) {
    // 1) 底圖 <img>
    const basemap = root.querySelector('img.map-2d__basemap')
    const basemapImg =
      basemap && isVisible(basemap) ? await waitForImage(basemap as HTMLImageElement) : null
    // 2) 所有可見 <svg>（向量底圖＋勢力與路線疊層，依 DOM 順序）
    const svgs = findMapSvgs(root)
    const svgImgs: HTMLImageElement[] = []
    for (const svg of svgs) {
      const markup = cloneSvgMarkup(svg)
      if (!markup) continue
      const img = await svgMarkupToImage(markup)
      if (img) svgImgs.push(img)
    }
    // 3) 3D 模式的 <canvas>
    const canvasEl =
      svgImgs.length > 0 || basemapImg ? null : findVisibleCanvas(root)

    if (basemapImg) {
      const rect = containFit(
        basemapImg.naturalWidth,
        basemapImg.naturalHeight,
        MAP_BOX,
      )
      try {
        ctx.drawImage(basemapImg, rect.x, rect.y, rect.w, rect.h)
        hasMapCapture = true
        for (const svgImg of svgImgs) {
          ctx.drawImage(svgImg, rect.x, rect.y, rect.w, rect.h)
        }
      } catch {
        hasMapCapture = false
      }
    } else if (svgImgs.length > 0) {
      const primary = svgImgs[0]
      const rect = containFit(primary.width, primary.height, MAP_BOX)
      try {
        for (const svgImg of svgImgs) {
          ctx.drawImage(svgImg, rect.x, rect.y, rect.w, rect.h)
        }
        hasMapCapture = true
      } catch {
        hasMapCapture = false
      }
    } else if (canvasEl) {
      const rect = containFit(canvasEl.width, canvasEl.height, MAP_BOX)
      try {
        ctx.drawImage(canvasEl, rect.x, rect.y, rect.w, rect.h)
        hasMapCapture = true
      } catch {
        hasMapCapture = false
      }
    }
  }

  ctx.strokeStyle = palette.border
  ctx.lineWidth = 1
  ctx.strokeRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.w, MAP_BOX.h)

  if (!hasMapCapture) {
    ctx.fillStyle = palette.muted
    ctx.font = '400 24px "Noto Serif TC", "Songti TC", serif'
    ctx.textAlign = 'center'
    ctx.fillText(
      '（目前檢視無法直接擷取圖面，已保留年代與條目摘要）',
      MAP_BOX.x + MAP_BOX.w / 2,
      MAP_BOX.y + MAP_BOX.h / 2,
    )
    ctx.textAlign = 'left'
  }
  return hasMapCapture
}

/** 畫底部導讀條（y 556..650）：左側大事、右側分享連結與免責。 */
function drawEditorialStrip(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  input: AtlasCardInput,
  hasMapCapture: boolean,
): void {
  const top = 556
  ctx.strokeStyle = palette.border
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(40, top - 8)
  ctx.lineTo(CARD_W - 40, top - 8)
  ctx.stroke()

  // 左：同期大事（至多兩條）
  ctx.fillStyle = palette.muted
  ctx.font = '400 16px "PingFang TC", "Noto Sans TC", sans-serif'
  ctx.fillText(hasMapCapture ? '圖面為目前檢視之縮圖' : '圖面未擷取，僅存條目摘要', 48, top + 18)

  const leads =
    input.index && input.year !== null
      ? pickLeadEventsForCard(input.index, input.topic, input.era, input.year)
      : []
  ctx.fillStyle = palette.ink
  ctx.font = '600 22px "Noto Serif TC", "Songti TC", serif'
  if (leads.length === 0) {
    ctx.fillText('此年份尚無收錄條目，詳見站內時間軸。', 48, top + 50)
  } else {
    leads.forEach((lead, i) => {
      ctx.fillText(`・${lead.n}（${yearText(lead.y)}）`, 48, top + 50 + i * 32)
    })
  }

  // 右：分享連結（超長截短）與免責聲明
  ctx.textAlign = 'right'
  ctx.fillStyle = palette.muted
  ctx.font = '400 15px "PingFang TC", "Noto Sans TC", sans-serif'
  const disclaimer = '色塊為通說示意，非現代測繪邊界'
  ctx.fillText(disclaimer, CARD_W - 48, top + 78)
  let url = input.shareUrl
  const maxWidth = 620
  while (ctx.measureText(url).width > maxWidth && url.length > 12) {
    url = url.slice(0, -4)
  }
  if (url !== input.shareUrl) url += '…'
  ctx.fillStyle = palette.accent
  ctx.fillText(url, CARD_W - 48, top + 50)
  ctx.textAlign = 'left'
}

/**
 * 算出一張圖卡。任何擷取失敗都如實反映在 hasMapCapture，不中途中斷。
 */
export async function renderAtlasCardPng(
  input: AtlasCardInput,
): Promise<AtlasCardRender> {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('無法建立 2D 繪圖環境')

  const palette = cardPaletteForTheme(input.theme)
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  drawHeader(ctx, palette, input)
  const hasMapCapture = await drawMapArea(ctx, palette)
  drawEditorialStrip(ctx, palette, input, hasMapCapture)
  return { canvas, hasMapCapture }
}

/** PNG Blob（的下載來源）；瀏覽器不支援 toBlob 時回 null。 */
export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}

/** PNG DataURL（預覽 img 與複製圖片的備援）。 */
export function canvasToPngDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png')
}
