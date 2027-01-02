/* 쌤작업실 AI 비서실 v2 서비스 워커
 * - 네트워크 우선(새 배포 즉시 반영) + 오프라인 실패 시 캐시 fallback
 * - 웹 푸시 수신/표시 (기존 비서실 푸시 구독과 같은 형식 유지)
 * - 캐시 버전을 올리면 예전 v1.7.x 캐시는 activate 에서 삭제됩니다.
 * - ai-office-v2.1.0: 교무수첩 읽기 전용 연동 키(무만료) + 일정·할 일 병합 표시
 */
const VERSION = 'ai-office-v2.1.0';
const CORE_CACHE = VERSION + '-core';
const RUNTIME_CACHE = VERSION + '-runtime';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets-v2/logo-pome.png',
  './assets-v2/room.png',
  './assets-v2/sticker-cal.png',
  './assets-v2/sticker-content.png',
  './assets-v2/sticker-talk.png',
  './assets-v2/sticker-todo.png',
  './src-v2/styles.css',
  './src-v2/config.js',
  './src-v2/ui.js',
  './src-v2/supabase.js',
  './src-v2/events.js',
  './src-v2/app.js',
  './src-v2/views/home.js',
  './src-v2/views/tasks.js',
  './src-v2/views/stats.js',
  './src-v2/views/talk.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    await Promise.all(CORE_ASSETS.map((url) => cache.add(url).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key !== CORE_CACHE && key !== RUNTIME_CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 다른 출처(CDN·폰트·Supabase): 캐시 우선, 백그라운드 갱신. Supabase API 는 캐시하지 않음.
  if (url.origin !== self.location.origin) {
    if (/\.supabase\.co$/.test(url.hostname) || url.hostname === 'esm.sh') {
      // API 응답은 캐시하지 않고 그대로 네트워크로 (esm.sh 모듈은 런타임 캐시에 둠)
      if (url.hostname === 'esm.sh') {
        event.respondWith((async () => {
          const cached = await caches.match(request);
          const network = fetch(request).then(async (response) => {
            if (response && response.ok) {
              const cache = await caches.open(RUNTIME_CACHE);
              cache.put(request, response.clone());
            }
            return response;
          }).catch(() => cached);
          return cached || network;
        })());
      }
      return;
    }
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const network = fetch(request).then(async (response) => {
        if (response && response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })());
    return;
  }

  // 같은 출처(우리 앱 정적 파일·이미지): 네트워크 우선, 실패 시 캐시
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response && response.ok) {
        const cache = await caches.open(CORE_CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch (err) {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
      return Response.error();
    }
  })());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const title = payload.title || '쌤작업실 AI 비서실';
  const options = {
    body: payload.body || '새 알림이 도착했어요.',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: payload.tag || 'ai-office',
    data: { url: payload.url || './index.html' },
    vibrate: [80, 40, 80],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './index.html';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (let i = 0; i < all.length; i += 1) {
      const client = all[i];
      if ('focus' in client) {
        client.focus();
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
