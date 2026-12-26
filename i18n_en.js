// 計測専用（公開しない）: 開くページに、計測の許可の見出しを足すだけ
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => { if(e.request.mode !== "navigate") return; e.respondWith(fetch(e.request).then((r) => { if(r.redirected || r.type === "opaqueredirect") return r; const h = new Headers(r.headers); h.set("Document-Policy", "js-profiling"); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); })); });
