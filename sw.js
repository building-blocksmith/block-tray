/* Keeps Block Tray working offline once it has loaded over HTTPS (or at localhost on the Mac).
   FILES must list every file the app loads, with the same ?v= numbers as index.html and the scripts.
   The cache name comes from this list, so raising a ?v= number here starts a fresh cache.
   The page itself is fetched from the network first, so a served app is always current,
   but only for 3 seconds before the offline copy opens instead. */
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest?v=1',
  'styles.css?v=23',
  'blocks.js?v=6',
  'app.js?v=37',
  'wooden-tap.wav?v=1',
  'maple-cube.png?v=3',
  'side-join.png?v=1',
  'stack-join.png?v=1',
  'icons/icon-192.png?v=1',
  'icons/icon-512.png?v=1',
  'icons/apple-touch-icon.png?v=1',
]

function hash(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0;
  return value.toString(36);
}

const CACHE = 'block-tray-' + hash(FILES.join('|'));

// Away from home (a cafe, a plane) the Mac can't be reached, and a lookup can hang for a long time.
// The page waits for the Mac for at most `ms`, then opens from the offline copy.
function fromNetwork(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slow')), ms);
    fetch(request).then(response => { clearTimeout(timer); resolve(response); },
      error => { clearTimeout(timer); reject(error); });
  });
}

// Each file is fetched whole, past the browser's own cache: that cache can hold only part of the
// tap sound (the <audio> element asks for it in pieces), and a piece can't be stored offline.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(FILES.map(file =>
    fetch(new Request(file, { cache: 'reload' })).then(response => {
      if (response.status !== 200) throw new Error(`${file} came back ${response.status}`);
      return cache.put(file, response);
    })))).then(() => self.skipWaiting()));
});

// The <audio> element asks for the sound in pieces ("Range: bytes=0-"). Safari plays it only
// if it gets those pieces back, so the stored file is cut to the piece asked for.
async function fromCache(request) {
  const found = await caches.match(request);
  if (!found) return fetch(request);
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range) return found;
  const body = await found.arrayBuffer();
  const size = body.byteLength;
  let start = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
  let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : size - 1;
  start = Math.max(0, start);
  end = Math.min(end, size - 1);
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': found.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => name.startsWith('block-tray-') && name !== CACHE)
      .map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fromNetwork(request, 3000).then(response => {
      if (!response.ok) throw new Error('not served');
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put('index.html', copy));
      return response;
    }).catch(() => caches.match('index.html')));
    return;
  }
  event.respondWith(fromCache(request));
});
