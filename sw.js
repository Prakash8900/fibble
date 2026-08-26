/**
 * Fibbl Local-First PWA Service Worker
 * Offline asset caching strategy for 100% offline static PWA
 */

const CACHE_NAME = 'fibbl-local-v6.0.0';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './config.js',
  './pages/dashboard.html',
  './pages/transactions.html',
  './pages/accounts.html',
  './pages/bills-subscriptions.html',
  './pages/credit-cards.html',
  './pages/loans.html',
  './pages/persons.html',
  './pages/planning.html',
  './pages/reminders.html',
  './pages/reports.html',
  './pages/tools.html',
  './pages/settings.html',
  './pages/profile.html',
  './pages/import.html',
  './pages/search.html',
  './assets/css/style.css',
  './assets/vendor/bootstrap/css/bootstrap.min.css',
  './assets/vendor/bootstrap/js/bootstrap.bundle.min.js',
  './assets/vendor/fontawesome/css/all.min.css',
  './assets/vendor/fontawesome/webfonts/fa-brands-400.ttf',
  './assets/vendor/fontawesome/webfonts/fa-brands-400.woff2',
  './assets/vendor/fontawesome/webfonts/fa-regular-400.ttf',
  './assets/vendor/fontawesome/webfonts/fa-regular-400.woff2',
  './assets/vendor/fontawesome/webfonts/fa-solid-900.ttf',
  './assets/vendor/fontawesome/webfonts/fa-solid-900.woff2',
  './assets/vendor/fontawesome/webfonts/fa-v4compatibility.ttf',
  './assets/vendor/fontawesome/webfonts/fa-v4compatibility.woff2',
  './assets/vendor/jquery/jquery.min.js',
  './assets/vendor/chartjs/chart.umd.min.js',
  './assets/js/db.js',
  './assets/js/storage.js',
  './assets/js/repository.js',
  './assets/js/app.js',
  './assets/js/dashboard.js',
  './assets/js/accounts.js',
  './assets/js/transactions.js',
  './assets/js/bills-subscriptions.js',
  './assets/js/tools.js',
  './assets/js/planning.js',
  './assets/js/credit-cards.js',
  './assets/js/loans.js',
  './assets/js/persons.js',
  './assets/js/reminders.js',
  './assets/js/reports.js',
  './assets/js/search.js',
  './assets/js/import.js',
  './assets/js/settings-page.js',
  './assets/js/profile.js',
  './assets/js/googleDrive.js',
  './assets/images/logo.png',
  './assets/images/apple-touch-icon.png',
  './assets/images/icons/bank_building.png',
  './assets/images/icons/cash_register.png',
  './assets/images/icons/gold_pyramid.png',
  './assets/images/icons/money_bag.png',
  './assets/images/icons/piggy_bank.png',
  './assets/images/icons/safe_vault.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  // Only cache GET requests for static assets
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then(networkResponse => {
        if (networkResponse && networkResponse.status === 200 && event.request.url.startsWith(self.location.origin)) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return networkResponse;
      }).catch(() => {
        // Return cached page or fallback if network offline
        return cached;
      });
    })
  );
});
