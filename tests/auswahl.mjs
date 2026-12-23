// Prüft die Auswahl beim Öffnen der Webseite und das Gelbe Design (Ordner gelb/): beide Knöpfe, Tastatur, Wechsel zurück,
// alle Kapitel und Grammatikthemen des Gelben Designs, offline und getrennte Startseiten im Speicher.
// Aufruf: node tests/auswahl.mjs
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
let aus = false; const fehlt = [];
const server = http.createServer((q, s) => {
  if (aus) { q.socket.destroy(); return; }
  let rel = decodeURIComponent(new URL(q.url, "http://x").pathname); if (rel.endsWith("/")) rel += "index.html";
  const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { fehlt.push(rel); s.writeHead(404); s.end(); return; }
  s.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" }); fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const U = `http://127.0.0.1:${server.address().port}/`;
const funde = []; const pruef = (ok, name) => { console.log((ok ? "OK    " : "FEHL  ") + name); if (!ok) funde.push(name); };
const browser = await chromium.launch(); const jsFehler = [], fremd = new Set();
const neu = async (o) => { const c = await browser.newContext(o); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", (e) => jsFehler.push(e.message)); p.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(U)) fremd.add(r.url()); }); return p; };
const breit = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);

try {
  const p = await neu({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.goto(U); await p.waitForSelector("#auswahl");
  pruef(await p.locator("#auswahl a").count() === 2 && !(await breit(p)), "Auswahl erscheint mit zwei Fenstern");
  if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], "auswahl.png") });
  await p.tap('#auswahl [data-design="gelb"]'); await p.waitForSelector(".hero");
  pruef(new URL(p.url()).pathname === "/gelb/index.html", "Knopf „Gelbes Design“ öffnet das Gelbe Design");
  await p.evaluate(() => { location.hash = "profile"; }); await p.tap('a[href="../"]'); await p.waitForSelector("#auswahl");
  pruef(await p.locator('[data-design="gelb"] em').count() === 1, "Zurück zur Auswahl, zuletzt benutztes Design markiert");
  await p.tap('#auswahl [data-design="dunkel"]'); await p.waitForFunction(() => typeof window.vtCourse === "object", null, { timeout: 30000 });
  pruef(await p.locator("#auswahl").count() === 0 && new URL(p.url()).pathname === "/index.html", "Knopf „Bisheriges Design“ öffnet das bisherige Design");
  await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 20000 });
  await p.evaluate(() => document.getElementById("btn-design").click()); await p.waitForSelector("#auswahl"); pruef(true, "Menü → „Design wechseln“ zeigt die Auswahl");
  // offline: beide Startseiten müssen getrennt aus dem Speicher kommen
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await p.waitForTimeout(1500);
  await p.goto(U + "gelb/index.html"); await p.waitForSelector(".hero"); await p.waitForTimeout(800);
  aus = true;
  await p.goto(U); await p.waitForSelector("#auswahl"); pruef(await p.evaluate(() => [...document.querySelectorAll("#auswahl img")].every((i) => i.complete && i.naturalWidth)), "Offline: Auswahl samt Bildern");
  await p.tap('#auswahl [data-design="gelb"]'); await p.waitForSelector(".hero"); pruef(true, "Offline: Gelbes Design");
  await p.goto(U + "gelb/"); await p.waitForSelector(".hero"); pruef(true, "Offline: gelb/ zeigt nicht das bisherige Design");
  await p.goto(U + "index.html"); await p.waitForSelector("#splash"); pruef(await p.locator("#auswahl").count() === 0, "Offline: bisheriges Design");
  aus = false;

  const t = await neu({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  await t.goto(U); await t.waitForSelector("#auswahl"); if (process.argv[2]) await t.screenshot({ path: path.join(process.argv[2], "auswahl_pc.png") });
  await t.keyboard.press("Tab"); await t.keyboard.press("Tab"); await t.keyboard.press("Shift+Tab"); await t.keyboard.press("Enter"); await t.waitForSelector(".hero");
  pruef(t.url().includes("/gelb/"), "Tastatur: Tab und Enter bedienen die Auswahl");

  const g = await neu({ viewport: { width: 320, height: 640 }, serviceWorkers: "block" });
  await g.goto(U + "gelb/index.html"); await g.waitForSelector(".hero");
  const r = await g.evaluate(async () => {
    const bad = [], geh = (h) => new Promise((ok) => { addEventListener("hashchange", () => setTimeout(ok, 0), { once: true }); location.hash = h; });
    const sieh = (n) => { if (document.documentElement.scrollWidth > innerWidth) bad.push("zu breit: " + n); if (/undefined|NaN|\[object|=>/.test(document.querySelector("#app").innerText)) bad.push("kaputter Text: " + n); if (!document.querySelector("#app").innerText.trim()) bad.push("leer: " + n); };
    const pause = () => new Promise((ok) => setTimeout(ok, 0));
    for (const c of CHAPTERS) { await geh("u_" + c.id); sieh(c.id); document.querySelector("[data-a=start]").click(); await pause(); sieh(c.id + " (Übung)"); }
    for (const x of GRAMMAR) { await geh("g_" + x.id); sieh(x.id); document.querySelector("[data-a=gram]").click(); await pause(); sieh(x.id + " (Karten)"); }
    for (const v of ["home", "gram", "profile", "board", "bag", "backup"]) { await geh("u_1A"); await geh(v); sieh(v); }
    return { bad, kapitel: CHAPTERS.length, themen: GRAMMAR.length };
  });
  pruef(r.kapitel > 190 && r.themen > 130 && !r.bad.length, `Gelbes Design: ${r.kapitel} Kapitel und ${r.themen} Grammatikthemen öffnen sich fehlerfrei ${r.bad.slice(0, 10).join("; ")}`);
  pruef(!jsFehler.length, "Keine Skriptfehler " + jsFehler.slice(0, 5).join("; "));
  pruef(!fehlt.length, "Alle Dateien vorhanden " + [...new Set(fehlt)].join(", "));
  pruef(!fremd.size, "Keine Anfragen an fremde Server " + [...fremd].slice(0, 3).join(", "));
} catch (e) { pruef(false, "Abbruch: " + String(e.message).split("\n")[0]); }
await browser.close(); server.closeAllConnections?.(); server.close();
if (funde.length) { fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "ergebnis", "auswahl.md"), "## Auswahl und Gelbes Design\n\n" + funde.map((f) => "- " + f).join("\n") + "\n"); process.exitCode = 1; }
else console.log("Alles in Ordnung");
