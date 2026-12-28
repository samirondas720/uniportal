const CACHE_NAME = "uniportal-v3";
const CORE_ASSETS = [
        "./",
        "./index.html",
        "./manifest.json",
        "./icon-192.png",
        "./icon-512.png"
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

        if (isHTML) {
                  event.respondWith(
                              new Promise((resolve) => {
                                            const timeoutId = setTimeout(() => {
                                                            caches.match("./index.html").then((cached) => {
                                                                              if (cached) resolve(cached);
                                                            });
                                            }, 3000);

                                            fetch(event.request)
                                              .then((response) => {
                                                                clearTimeout(timeoutId);
                                                                if (response.ok) {
                                                                                    const copy = response.clone();
                                                                                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                                                                }
                                                                resolve(response);
                                              })
                                              .catch(() => {
                                                                clearTimeout(timeoutId);
                                                                caches.match("./index.html").then((cached) => resolve(cached));
                                              });
                              })
                            );
                  return;
        }

        event.respondWith(
                  caches.match(event.request).then((cached) => {
                              if (cached) return cached;
                              return fetch(event.request)
                                .then((response) => {
                                                if (response.ok && url.origin === self.location.origin) {
                                                                  const copy = response.clone();
                                                                  caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                                                }
                                                return response;
                                })
                                .catch(() => caches.match("./index.html"));
                  })
                );
});
