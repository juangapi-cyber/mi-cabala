// Al cambiar cualquier archivo, sube el número de versión.
const V = 'cabala-6';
const F = [
 "./",
 "index.html",
 "estilo.css",
 "app.js",
 "textos.js",
 "manifest.webmanifest",
 "iconos/icono-180.png",
 "iconos/icono-192.png",
 "iconos/icono-512.png",
 "lib/frank-hebrew.woff2",
 "lib/frank-latin.woff2",
 "lib/pdf.min.mjs",
 "lib/pdf.worker.min.mjs",
 "lib/rubik-latin.woff2",
 "lib/fuentes_pdf/FoxitDingbats.pfb",
 "lib/fuentes_pdf/FoxitFixed.pfb",
 "lib/fuentes_pdf/FoxitFixedBold.pfb",
 "lib/fuentes_pdf/FoxitFixedBoldItalic.pfb",
 "lib/fuentes_pdf/FoxitFixedItalic.pfb",
 "lib/fuentes_pdf/FoxitSerif.pfb",
 "lib/fuentes_pdf/FoxitSerifBold.pfb",
 "lib/fuentes_pdf/FoxitSerifBoldItalic.pfb",
 "lib/fuentes_pdf/FoxitSerifItalic.pfb",
 "lib/fuentes_pdf/FoxitSymbol.pfb",
 "lib/fuentes_pdf/LiberationSans-Bold.ttf",
 "lib/fuentes_pdf/LiberationSans-BoldItalic.ttf",
 "lib/fuentes_pdf/LiberationSans-Italic.ttf",
 "lib/fuentes_pdf/LiberationSans-Regular.ttf"
];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('cabala-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
