/* 允贞的小账本 — 网络优先，离线兜底（不缓存 HTML 导航，保证新版本立即生效） */
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(
    caches.open('ledger-v1').then((c) => c.addAll(['./icon-192.png', './icon-512.png', './manifest.webmanifest']))
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./index.html')))
    return
  }
  if (req.destination === 'document') return
  e.respondWith(
    caches.match(req).then((hit) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone()
            caches.open('ledger-v1').then((c) => c.put(req, clone))
          }
          return res
        })
        .catch(() => hit)
      return hit || fetched
    })
  )
})
