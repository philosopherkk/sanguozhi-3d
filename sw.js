/**
 * 歷史回顧 service worker（PWA 離線快取）。
 *
 * 策略：
 * - 安裝：預快取應用骨架（'./'、favicon、manifest）；單一檔失敗不擋安裝。
 * - 啟動：清掉舊版 hf-cache-* 快取，並立刻接管已開啟的頁面。
 * - 抓取：只處理同源的 GET，避開 /api/；
 *   頁面導航採「網路優先」，離線時退回快取（再退 './'）；
 *   靜態資源（指令碼、樣式、圖片、字型）採「快取優先＋背景更新」。
 *
 * 本檔由建置原樣複製（public/），注釋與字串一律正體中文書面語。
 */

const CACHE_NAME = 'hf-cache-v1'

// 安裝時預快取的骨架檔；個別失敗只記錄、不中斷安裝。
const PRECACHE_URLS = ['./', './favicon.svg', './manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            await cache.add(url)
          } catch {
            // 單檔失敗（例如離線安裝時取不到字型）不擋整個安裝。
          }
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key.startsWith('hf-cache-'))
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

// 同源 GET 且非 API 路徑才介入；其餘直接放行給網路。
function cacheable(request) {
  if (request.method !== 'GET') return false
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return false
  if (url.pathname.startsWith('/api/')) return false
  return true
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (!cacheable(request)) return

  // 導航（頁面載入）：網路優先，離線退回快取，再退應用骨架。
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          if (fresh && fresh.ok) {
            const cache = await caches.open(CACHE_NAME)
            cache.put(request, fresh.clone()).catch(() => {})
            const rootPath = new URL('./', self.location.href).pathname
            if (new URL(request.url).pathname === rootPath) {
              cache.put('./', fresh.clone()).catch(() => {})
            }
          }
          return fresh
        } catch {
          const cache = await caches.open(CACHE_NAME)
          const cached =
            (await cache.match(request, { ignoreSearch: true })) ??
            (await cache.match('./'))
          return (
            cached ??
            new Response('離線且無可用快取', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          )
        }
      })(),
    )
    return
  }

  // 靜態資源：快取優先，背景更新（stale-while-revalidate）。
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(request)
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(request, response.clone()).catch(() => {})
          }
          return response
        })
        .catch(() => null)
      return (
        cached ??
        (await network) ??
        new Response('離線且無法取得資源', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      )
    })(),
  )
})