// Serve solo per poter installare l'app sul telefono: non salva niente, prende sempre la versione aggiornata dalla rete
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => { if (e.request.mode === "navigate") e.respondWith(fetch(e.request)); });
