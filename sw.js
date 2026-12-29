const CACHE_NAME = "uniportal-v8";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

// External assets needed for styling/fonts to work offline
const EXTERNAL_CACHE_HOSTS = [
  "cdn.tailwindcss.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  const isHTML =
    event.request.mode === "navigate" ||
    (event.request.headers.get("accept") || "").includes("text/html");

  // Network-first (3s timeout) for HTML so online users get fresh updates,
  // while offline or slow connections fall back to cached index.html.
  if (isHTML) {
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        const finish = (res) => {
          if (!settled) {
            settled = true;
            resolve(res);
          }
        };

        const timeoutId = setTimeout(() => {
          caches.match("./index.html").then((cached) => {
            if (cached) finish(cached);
          });
        }, 3000);

        fetch(event.request)
          .then((response) => {
            clearTimeout(timeoutId);
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, copy.clone());
                cache.put("./index.html", copy);
              });
            }
            finish(response);
          })
          .catch(() => {
            clearTimeout(timeoutId);
            caches.match("./index.html").then((cached) => {
              finish(cached || new Response("Offline", { status: 503 }));
            });
          });
      })
    );
    return;
  }

  const shouldCache =
    url.origin === self.location.origin ||
    EXTERNAL_CACHE_HOSTS.includes(url.hostname);

  // Cache-first for local assets, Tailwind CDN, and Google Fonts.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (shouldCache && (response.ok || response.type === "opaque")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    })
  );
});
