/* AI 비서실 서비스 워커
 * - 앱 껍데기 캐싱(오프라인에서도 3D 화면이 뜨도록)
 * - 웹 푸시 수신/표시
 * CDN(Three.js, Supabase)은 캐시 우선 + 백그라운드 갱신으로 처리합니다.
 */
const VERSION = 'ai-office-v1.6.2';
const CORE_CACHE = VERSION + '-core';
const RUNTIME_CACHE = VERSION + '-runtime';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/fonts/SuSuGothicMW.woff',
  './src/styles.css',
  './src/app.js',
  './src/config.js',
  './src/office3d.js',
  './src/floors.js',
  './src/three/diorama.js',
  './src/three/nav.js',
  './src/assistants/registry.js',
  './src/lib/store.js',
  './src/lib/date-parser.js',
  './src/lib/blog-stats.js',
  './src/lib/schedule-utils.js',
  './src/lib/ui.js',
  './src/lib/avatar.js',
  './src/lib/cafe-data.js',
  './src/lib/room-chat.js',
  './src/lib/agenda.js',
  './src/lib/school-meal.js',
  './src/lib/school-schedule.js',
  './src/lib/cafe-quiz.js',
  './src/lib/cafe-tips.js',
  './src/lib/library-likes.js',
  './src/views/chat.js',
  './src/views/cafe.js',
  './src/views/library.js',
  './src/views/room.js',
  './src/views/meeting.js',
  './src/views/meeting-chat.js',
  './src/views/ceo.js',
  './src/views/requests.js',
  './src/views/board.js',
  './src/views/schedule.js',
  './src/views/blog.js',
  './src/views/todo.js',
  './src/views/overview-calendar.js',
  './src/views/manage.js',
  './src/views/director.js',
  './src/views/notifications.js',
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
    await Promise.all(keys.filter((key) => key !== CORE_CACHE && key !== RUNTIME_CACHE).map((key) => caches.delete(key)));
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

  // 다른 출처(CDN): 캐시 우선, 백그라운드에서 갱신
  if (url.origin !== self.location.origin) {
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

  // 페이지 이동: 네트워크 우선, 실패 시 캐시된 index
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        const cache = await caches.open(CORE_CACHE);
        cache.put('./index.html', response.clone());
        return response;
      } catch (err) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // 같은 출처 정적 파일: 네트워크 우선(최신 배포 즉시 반영) + 실패 시 캐시 fallback
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response && response.ok) {
        const cache = await caches.open(CORE_CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch (err) {
      return (await caches.match(request)) || Response.error();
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
  const title = payload.title || 'AI 비서실';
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
