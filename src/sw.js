// Chapter 6: our own service worker.
// Before: vite-plugin-pwa generated a stock worker for us ("generateSW" mode).
// Now ("injectManifest" mode): we own this file — so we can add the `sync`
// event listener that generateSW could never give us.
import { clientsClaim } from 'workbox-core';
import {
  precacheAndRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL
} from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { SYNC_TAG, syncPendingNotes } from './db/sync-core';

// --- App shell precaching (same behavior the old generateSW config produced) ---
// The build injects the asset list from vite.config.js globPatterns here.
precacheAndRoute(self.__WB_MANIFEST ?? []);
cleanupOutdatedCaches();

// SPA navigation fallback: offline page loads serve the cached shell.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// Runtime caching for the API — this used to live in vite.config.js.
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new NetworkFirst({
    cacheName: 'api-cache',
    plugins: [new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 })]
  })
);

// Chapter 7, lesson: pick the strategy to match how the data changes.
//   • App shell  → precache (replaced wholesale on every deploy)
//   • /api data  → NetworkFirst (fresh if we can be, stale beats broken)
//   • Fonts      → CacheFirst (they never change; never pay network for them)
// Without this route, Inter came from Google Fonts over the network on every
// cold start — the one uncached gap in an otherwise offline-first app.
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts',
    plugins: [
      // Cache only real successes (status 0 = opaque but served, e.g. CORS-limited)
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 })
    ]
  })
);

// --- Update prompt flow ---
// UpdatePrompt.vue's "Refresh" button → registerSW(true) → posts SKIP_WAITING.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// --- Chapter 6: Background Sync ---
// The only place this event fires: the service worker. Our page code merely
// asks for it with registration.sync.register(SYNC_TAG).
self.addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG) {
    // If syncPendingNotes() rejects (offline / API down), this rejection tells
    // the browser to retry the tag later with exponential backoff — for free.
    event.waitUntil(handleNotesSync());
  }
});

async function handleNotesSync() {
  const { synced } = await syncPendingNotes();
  console.log(`[sw] background sync pushed ${synced} note(s)`);
  // The SW can't touch the DOM — tell open app windows to re-read their lists
  // so the "pending" cloud icons disappear.
  const clients = await self.clients.matchAll({ type: 'window' });
  clients.forEach((client) => client.postMessage({ type: 'notes-synced', synced }));
}

// --- Chapter 7 preview: Push (uncomment when we add VAPID keys + a sender) ---
// self.addEventListener('push', (event) => {
//   const data = event.data?.json() ?? {};
//   event.waitUntil(
//     self.registration.showNotification(data.title ?? 'Notes', {
//       body: data.body ?? '',
//       tag: 'notes-push'
//     })
//   );
// });
// self.addEventListener('notificationclick', (event) => { ... clients.matchAll + focus/openWindow ... });
