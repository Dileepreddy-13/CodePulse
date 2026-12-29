/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = 'codepulse-offline-v1';
const PRECACHE_URLS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/favicon-dark.svg',
  '/favicon-light.svg',
];

// Install Event: Precache static assets with resilient fallback
self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        await cache.addAll(PRECACHE_URLS);
      } catch {
        // Resilient fallback: cache available assets so a single missing resource does not abort installation
        await Promise.allSettled(
          PRECACHE_URLS.map(async (url) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 8000);
            try {
              const response = await fetch(url, { signal: controller.signal });
              if (response.ok) {
                await cache.put(url, response);
              }
            } finally {
              clearTimeout(timer);
            }
          }),
        );
      }
    }).then(() => {
      return self.skipWaiting();
    }),
  );
});

// Activate Event: Cleanup stale caches
self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      );
    }).then(() => {
      return self.clients.claim();
    }),
  );
});

// Fetch Event: Network-First with Cache Fallback for problem data and static assets
self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url);

  // Skip non-GET or mutation API endpoints (handled by mutation queue)
  if (event.request.method !== 'GET') return;

  if (url.pathname.startsWith('/api/problems') || url.pathname.startsWith('/_next/static/')) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    event.respondWith(
      fetch(event.request, { signal: controller.signal })
        .then((networkResponse) => {
          clearTimeout(timer);
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          clearTimeout(timer);
          return caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return new Response(JSON.stringify({ offline: true, error: 'Network unavailable' }), {
              headers: { 'Content-Type': 'application/json' },
              status: 503,
            });
          });
        }),
    );
  }
});

export interface SyncEvent extends ExtendableEvent {
  readonly lastChance: boolean;
  readonly tag: string;
}

export interface ServiceWorkerOutgoingMessage {
  type: 'TRIGGER_BACKGROUND_SYNC';
  timestamp: number;
}

export interface ServiceWorkerIncomingMessage {
  type: 'SKIP_WAITING' | 'TRIGGER_SYNC';
}

// Sync Event: Service Worker Background Sync API (Chromium / Edge / Android)
self.addEventListener('sync', ((event: Event) => {
  const syncEvent = event as SyncEvent;
  if (syncEvent.tag === 'codepulse-mutation-sync') {
    const outgoing: ServiceWorkerOutgoingMessage = {
      type: 'TRIGGER_BACKGROUND_SYNC',
      timestamp: Date.now(),
    };
    syncEvent.waitUntil(
      self.clients.matchAll().then((clients) => {
        for (const client of clients) {
          client.postMessage(outgoing);
        }
      }),
    );
  }
}) as EventListener);

// Message Event: Manual sync trigger from application UI
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  const payload = event.data as Partial<ServiceWorkerIncomingMessage> | null;
  if (payload?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  } else if (payload?.type === 'TRIGGER_SYNC') {
    const outgoing: ServiceWorkerOutgoingMessage = {
      type: 'TRIGGER_BACKGROUND_SYNC',
      timestamp: Date.now(),
    };
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        for (const client of clients) {
          client.postMessage(outgoing);
        }
      }),
    );
  }
});

export {};
