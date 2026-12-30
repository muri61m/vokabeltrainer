/* VokabelTrainer – Service Worker: App offline verfügbar, Updates im Hintergrund */
const CACHE = "vt-online-v13";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  /* Auswahl beim Öffnen und zweite App (English Club) im Ordner gelb/ */
  "./auswahl/gelb.webp", "./auswahl/dunkel.webp",
  "./gelb/index.html"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* Kennung einer Antwort, um eine neue Version zu erkennen */
const sig = (r) => r ? [r.headers.get("etag"), r.headers.get("last-modified"), r.headers.get("content-length")].join("|") : "";
/* Startseiten: zuerst aus dem Netz, damit neue Versionen sofort gelten; nach 3 Sekunden ohne Antwort oder offline aus dem Speicher.
   Andere eigene Dateien: sofort aus dem Speicher, gleichzeitig im Hintergrund aktualisieren.
   Fremde Adressen (Wörterbuch, Stimme) gehen unverändert ins Netz. */
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const page = req.mode === "navigate";
  /* Alte Lesezeichen der entfernten App im Ordner hafen/ führen zur Auswahl */
  if (page && new URL(req.url).pathname.startsWith(new URL("./hafen/", self.location).pathname)) { e.respondWith(Response.redirect(new URL("./", self.location).href)); return; }
  /* Beide Apps haben eine eigene Startseite; sie dürfen sich im Speicher nie gegenseitig ersetzen */
  const start = new URL(req.url).pathname.startsWith(new URL("./gelb/", self.location).pathname) ? "./gelb/index.html" : "./index.html";
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = (await c.match(req, { ignoreSearch: true })) || (page ? await c.match(start) : null);
    let ausSpeicher = false;
    const net = fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(async (res) => {
      if (res && res.ok && res.type === "basic") {
        const changed = page && ausSpeicher && hit && sig(hit) !== "||" && sig(res) !== "||" && sig(hit) !== sig(res);
        const legeAb = Promise.all([c.put(req, res.clone()), page ? c.put(start, res.clone()) : null]).catch(() => {});
        e.waitUntil(legeAb);
        if (changed) {
          await legeAb;
          const all = await self.clients.matchAll({ type: "window" });
          all.forEach((w) => w.postMessage({ type: "vt-update" }));
        }
      }
      return res;
    }).catch(() => null);
    if (hit && page) {
      const frisch = await Promise.race([net, new Promise((r) => setTimeout(r, 3000, null))]);
      if (frisch && frisch.ok) return frisch;
    }
    if (hit) { ausSpeicher = true; e.waitUntil(net); return hit; }
    return (await net) || new Response("Offline – bitte einmal mit Internet öffnen.", { status: 503, statusText: "Offline", headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }));
});
