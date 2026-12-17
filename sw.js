importScripts('./build-info.js');

const BASE = new URL(self.registration.scope);
const PREFIX = 'salah-static:' + BASE.pathname + ':';
// Keep the corrected web shell separate from the cache of the shipped 1.6.8 APK/PWA.
const CACHE_NAME = PREFIX + 'build-' + SalahBuild.versionCode + '-web4';
const legacyIcons = ['ocean', 'midnight', 'sand', 'slate', 'mihrab', 'minaret', 'compass', 'mat'];
const palettes = ['forest', 'ocean', 'midnight', 'sand', 'slate'];
const iconDesigns = ['crescent', 'mihrab', 'minaret', 'compass', 'mat'];
const iconFiles = palettes.flatMap(palette => iconDesigns.flatMap(icon => [
  './install/' + palette + '-' + icon + '.html',
  './manifest-' + palette + '-' + icon + '.webmanifest',
  ...[180, 192, 512].map(size => './icons/art/' + palette + '/' + icon + '-' + size + '.png')
]));
const FILES = [
  './', './index.html', './styles.css', './locales.js', './region.js', './solar.js', './providers.js', './timetable.js',
  './audio.js', './hijri.js', './compass.js', './alerts.js', './platform.js', './build-info.js', './updates.js', './app.js',
  './al-mulk.js', './learn-text.js', './learn-topics.js', './learn-evidence.js', './learn.js', './remembrance.js', './remembrance.json', './media/damascus.mp3',
  './manifest.webmanifest', './vendor/magvar/magvar.mjs', './vendor/magvar/utils.mjs', './vendor/magvar/WMMCOF2025.mjs',
  './install/icon.js', ...['forest', ...legacyIcons].map(name => './install/' + name + '.html'),
  ...legacyIcons.map(name => './manifest-' + name + '.webmanifest'), ...iconFiles
].map(path => new URL(path, BASE).href);
const index = new URL('./index.html', BASE);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' }))))
    // Build 27's app and locale changes are copy only. Existing pages can
    // continue using the old wording until their next regular navigation.
    .then(() => SalahBuild.versionCode === 27 ? self.skipWaiting() : undefined));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key))))
    .then(async () => {
      await self.clients.claim();
      try {
        const subscription = await self.registration.pushManager?.getSubscription();
        await subscription?.unsubscribe();
      } catch {}
    }));
});
self.addEventListener('message', event => {
  if (event.data === 'salah-version') event.ports[0]?.postMessage(SalahBuild.versionCode);
  if (event.data === 'salah-activate') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname) ||
      url.pathname.startsWith(BASE.pathname + 'api/') || url.pathname.startsWith(BASE.pathname + 'updates/')) return;
  url.search = '';
  const asset = url.href;
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    const hit = await cache.match(asset);
    if (hit) return hit;
    try {
      return await fetch(request);
    } catch {
      if (request.mode === 'navigate') {
        const page = await cache.match(index.href);
        if (page) return page;
      }
      return new Response('Unavailable offline', { status: 503, statusText: 'Offline' });
    }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type:'window', includeUncontrolled:true }).then(clients => {
    const salah = clients.find(client => {
      const url = new URL(client.url);
      return url.origin === BASE.origin && [BASE.pathname, index.pathname].includes(url.pathname);
    });
    return salah ? salah.focus() : self.clients.openWindow(BASE.href);
  }));
});
