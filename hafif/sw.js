// Bei jeder Änderung an der App die Nummer erhöhen, sonst sehen Geräte die alte Fassung.
const C = 'hafif-8', F = ['./', 'index.html', 'style.css', 'foods.js', 'recipes.js', 'calc.js', 'plate.js', 'uebungen.js', 'plan.js', 'schritte.js', 'ki.js', 'training.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png',
  ...[400, 700, 900].flatMap(w => ['latin', 'latin-ext'].map(s => `fonts/alegreya-sans-${s}-${w}-normal.woff2`))];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Nur eigene Zwischenspeicher löschen: Die Kochbuch-App im Hauptordner nutzt dieselbe Adresse.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('hafif-') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
