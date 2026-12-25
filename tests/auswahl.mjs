// Prüft die Auswahl beim Öffnen der Webseite, den English Club (Ordner gelb/) und das HUD (gelb/#hud): alle Knöpfe, Tastatur, Wechsel zurück,
// alle Kapitel, Übungsarten, Grammatikthemen und Texte des English Club, offline und getrennte Startseiten im Speicher.
// Aufruf: node tests/auswahl.mjs [chromium|firefox|webkit] [Ordner für Bilder]   (Standard: chromium)
// Firefox und WebKit prüfen Auswahl, HUD und alle Ansichten. Handy-Tippen, Start ohne Internet und Update prüft Chromium, in echten Browsern tests/echt.mjs.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const WAHL = process.argv.slice(2), ART = WAHL.find((x) => /^(?:chromium|firefox|webkit)$/.test(x)) || "chromium", BILDER = WAHL.find((x) => x !== ART), motor = createRequire(import.meta.url)("playwright")[ART];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
let aus = false, stand = "a", langsam = 0; const fehlt = [];
const server = http.createServer((q, s) => {
  if (aus) { q.socket.destroy(); return; }
  let rel = decodeURIComponent(new URL(q.url, "http://x").pathname); if (rel.endsWith("/")) rel += "index.html";
  const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { fehlt.push(rel); s.writeHead(404); s.end(); return; }
  setTimeout(() => { s.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache", ETag: `"${stand}"` }); fs.createReadStream(f).pipe(s); }, rel.endsWith("/gelb/index.html") ? langsam : 0);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const U = `http://127.0.0.1:${server.address().port}/`;
const funde = []; const pruef = (ok, name) => { console.log((ok ? "OK    " : "FEHL  ") + name); if (!ok) funde.push(name); };
const browser = await motor.launch(); const jsFehler = [], fremd = new Set();
const neu = async (o) => { const c = await browser.newContext(o); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", (e) => jsFehler.push(e.message)); p.on("request", (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(U)) fremd.add(r.url()); }); return p; };
const breit = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);

try {
  if (ART === "chromium") {
  const p = await neu({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await p.goto(U); await p.waitForSelector("#auswahl");
  pruef(await p.locator("#auswahl a").count() === 3 && !(await breit(p)), "Auswahl erscheint mit drei Fenstern");
  if (BILDER) await p.screenshot({ path: path.join(BILDER, "auswahl.png") });
  await p.tap('#auswahl [data-design="gelb"]'); await p.waitForSelector(".course");
  pruef(new URL(p.url()).pathname === "/gelb/index.html", "Knopf „English Club“ öffnet den English Club");
  if (BILDER) { await p.evaluate(() => closeSheet()); await p.screenshot({ path: path.join(BILDER, "club.png") }); }
  await p.evaluate(() => { closeSheet(); home(); }); await p.tap(".zurAuswahl"); await p.waitForSelector("#auswahl"); pruef(true, "English Club: Knopf „Auswahl“ auf der Startseite führt zurück");
  await p.tap('#auswahl [data-design="gelb"]'); await p.waitForSelector(".course");
  await p.evaluate(() => { closeSheet(); profile(); }); await p.tap('button:has-text("Design wechseln")'); await p.waitForSelector("#auswahl");
  pruef(await p.locator('[data-design="gelb"] em').count() === 1, "Zurück zur Auswahl, zuletzt benutztes Design markiert");
  await p.tap('#auswahl [data-design="dunkel"]'); await p.waitForFunction(() => typeof window.vtCourse === "object", null, { timeout: 30000 });
  pruef(await p.locator("#auswahl").count() === 0, "Knopf „VokabelTrainer“ öffnet das bisherige Design");
  await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 20000 });
  await p.evaluate(() => document.getElementById("btn-design").click()); await p.waitForSelector("#auswahl"); pruef(true, "Menü → „Design wechseln“ zeigt die Auswahl");
  // offline: beide Startseiten müssen getrennt aus dem Speicher kommen
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await p.waitForTimeout(1500);
  await p.goto(U + "gelb/index.html"); await p.waitForSelector(".course"); await p.waitForTimeout(800);
  aus = true;
  await p.goto(U); await p.waitForSelector("#auswahl"); pruef(await p.evaluate(() => [...document.querySelectorAll("#auswahl img")].every((i) => i.complete && i.naturalWidth)), "Offline: Auswahl samt Bildern");
  await p.tap('#auswahl [data-design="gelb"]'); await p.waitForSelector(".course"); pruef(true, "Offline: English Club");
  pruef(await p.evaluate(() => !document.querySelector(".cockpit, .hudRing") && getComputedStyle(document.querySelector("header")).backgroundColor === "rgb(255, 204, 0)"), "English Club bleibt gelb");
  await p.goto(U); await p.waitForSelector("#auswahl"); await p.tap('#auswahl [data-design="hud"]'); await p.waitForSelector(".cockpit"); pruef(await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check("700 20px Orbitron") && document.fonts.check("500 20px Rajdhani"); }), "Offline: HUD samt Schriften");
  await p.goto(U + "gelb/"); await p.waitForSelector(".course"); pruef(true, "Offline: gelb/ zeigt nicht das bisherige Design");
  await p.goto(U + "index.html"); await p.waitForSelector("#auswahl"); pruef(true, "App-Symbol und alte Lesezeichen (index.html): Auswahl erscheint");
  await p.goto(U + "index.html?direkt"); await p.waitForSelector("#splash"); pruef(await p.locator("#auswahl").count() === 0, "Offline: bisheriges Design");
  aus = false;
  // neue Version bei langsamem Netz: Die App kommt aus dem Speicher, die neue Version wird im Hintergrund geladen und gemeldet
  await p.goto(U + "gelb/index.html"); await p.waitForSelector(".course"); await p.waitForTimeout(800); pruef(await p.locator("#neuLeiste").count() === 0, "English Club: ohne neue Version keine Meldung");
  stand = "b"; langsam = 5000; await p.reload(); await p.waitForSelector(".course"); await p.waitForSelector("#neuLeiste"); langsam = 0;
  if (BILDER) await p.screenshot({ path: path.join(BILDER, "club_neue_version.png") });
  await Promise.all([p.waitForNavigation(), p.tap('#neuLeiste button:has-text("Jetzt neu laden")')]); await p.waitForSelector(".course"); await p.waitForTimeout(500); pruef(await p.locator("#neuLeiste").count() === 0, "English Club: Leiste „Neue Version geladen“ erscheint und „Jetzt neu laden“ holt die neue Version");
  }

  const t = await neu({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  await t.goto(U); await t.waitForSelector("#auswahl"); if (BILDER) await t.screenshot({ path: path.join(BILDER, "auswahl_pc.png") });
  pruef(await t.evaluate(() => { const b = [...document.querySelectorAll("#auswahl img")]; return b.length === 3 && Promise.all(b.map((i) => i.decode())).then(() => true, () => false); }) && !(await breit(t)), "Auswahl mit drei Bildern");
  // Safari springt mit Tab nur dann auf Links, wenn das im Mac so eingestellt ist
  if (ART !== "webkit") {
  await t.keyboard.press("Tab"); await t.keyboard.press("Tab"); await t.keyboard.press("Tab"); await t.keyboard.press("Shift+Tab"); await t.keyboard.press("Enter"); await t.waitForSelector(".course");
  pruef(t.url().endsWith("/gelb/index.html"), "Tastatur: Tab und Enter bedienen die Auswahl");
  }

  // HUD: gleicher Lernstand, Startbild verschwindet, Reaktor zeigt die echten Werte und liest den Bericht vor
  const h = await neu({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await h.goto(U + "gelb/index.html"); await h.waitForSelector(".course"); await h.evaluate(() => { closeSheet(); p.daily = 64; p.points = 1234; save(); });
  await h.goto(U); await h.waitForSelector("#auswahl"); await h.click('#auswahl [data-design="hud"]'); await h.waitForSelector(".cockpit"); await h.waitForSelector("#hudStart", { state: "detached" });
  const hud = await h.evaluate(() => { closeSheet(); let laut = ""; const alt = speak; speak = (t) => (laut = t); document.querySelector(".kern2").click(); speak = alt; return { an: document.querySelectorAll(".cockpit .spule.an").length, spulen: document.querySelectorAll(".cockpit .spule").length, z: document.querySelector(".cockpit .z").textContent, punkte: document.querySelector(".mitte").innerText.includes("1.234"), laut, boot: document.documentElement.classList.contains("hudBoot") }; });
  pruef(hud.an === 6 && hud.spulen === 10 && hud.z === "64" && hud.punkte && /^Good .+words? /.test(hud.laut) && !hud.boot, "HUD: Reaktor mit dem Lernstand des English Club, Lagebericht auf Englisch " + JSON.stringify(hud));
  pruef(await h.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((x) => /Orbitron|Rajdhani/.test(x.family) && x.status === "loaded").length >= 2 && getComputedStyle(document.documentElement).backgroundColor === "rgb(2, 8, 19)"; }), "HUD: Schriften und dunkler Hintergrund");
  // Bis zu 6 Sekunden auf ein anderes Bild warten: Prüfrechner ohne Grafikkarte sind langsam
  const szene = (p) => p.evaluate(async () => { const c = document.getElementById("hudSzene"), b = () => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) { n++; s = (s * 31 + i + d[i]) % 1e9; } return [n, s]; };
    const P = CanvasRenderingContext2D.prototype, alt = P.clearRect, still = matchMedia("(prefers-reduced-motion:reduce)").matches; let bilder = 0, bewegt = false; P.clearRect = function (...a) { if (this.canvas === c) bilder++; return alt.apply(this, a); };
    const x = b(); for (let i = 0; i < (still ? 2 : 12) && !bewegt; i++) { await new Promise((r) => setTimeout(r, 500)); bewegt = x[1] !== b()[1]; } P.clearRect = alt; return { gemalt: x[0] > 500, bewegt, bilder, sichtbar: !document.hidden }; });
  const s1 = await szene(h); await h.emulateMedia({ reducedMotion: "reduce" }); await h.waitForTimeout(200); const s2 = await szene(h);
  pruef(s1.gemalt && s1.bewegt && s2.gemalt && !s2.bewegt, "HUD: Szene bewegt sich, bei „Bewegung reduzieren“ steht sie still " + JSON.stringify([s1, s2]));
  if (BILDER) await h.screenshot({ path: path.join(BILDER, "hud.png") });

  const ansichten = async (name, adresse) => {
  const g = await neu({ viewport: { width: 320, height: 640 }, serviceWorkers: "block" });
  await g.goto(U + adresse); await g.waitForSelector(".course");
  const r = await g.evaluate(() => {
    const bad = [], sieh = (n) => { if (document.documentElement.scrollWidth > innerWidth) bad.push("zu breit: " + n); if (/undefined|NaN|\[object/.test(main.innerText)) bad.push("kaputter Text: " + n); if (!main.innerText.trim()) bad.push("leer: " + n); };
    for (let l = 0; l < 6; l++) { p.lv = l; for (let t = 0; t < 3; t++) { home(t); sieh("Start " + l + t); } pathway(); sieh("Lernweg " + l); contextTest(); sieh("Situation " + l); puzzles(); sieh("Satzbau " + l); }
    units.forEach((u, i) => { setup(i); sieh(u[0]); for (let m = 0; m < modes.length; m++) { mode = m; settings(); start(); sieh(u[0] + " Modus " + m); } });
    lessons.forEach((x, i) => { rule(i); sieh(x[0]); for (let t = 0; t < 3; t++) { gstart(t); sieh(x[0] + " Übung " + t); } });
    stories.forEach((x, i) => { for (let m = 0; m < 4; m++) { workshop(i, m); sieh(x.title + " " + m); } });
    for (const f of [profile, closet, album, yard, rank, verbHome, checkIntro, searchPage, () => game()]) { f(); sieh(f.name); }
    themes.forEach((t, i) => { topic = i; begin(); bag.n = bag.deck.length; showBag(); sieh("Koffer " + t[1]); });
    // Inhalt: jede Karte vollständig und einmalig, jede Aufgabe mit genau einer Lösung in der Auswahl
    if (new Set(words.map((w) => w[0])).size !== words.length || words.some((w) => !w[0] || !w[1] || !w[2])) bad.push("Karten doppelt oder unvollständig");
    banks.forEach((b, i) => { if (b.some(([q, a, h, o]) => !o.includes(a) || new Set(o).size !== o.length || q.split("_").length !== 2)) bad.push("Aufgabe ohne eindeutige Lösung: " + lessons[i][0]); });
    return { bad, karten: words.length, themen: lessons.length, aufgaben: banks.reduce((n, b) => n + b.length, 0) };
  });
  pruef(r.karten > 5000 && r.themen === 48 && !r.bad.length, `${name}: ${r.karten} Karten, ${r.themen} Grammatikthemen mit ${r.aufgaben} Aufgaben, alle Ansichten fehlerfrei ${r.bad.slice(0, 10).join("; ")}`);
  };
  await Promise.all([ansichten("English Club", "gelb/index.html"), ansichten("HUD", "gelb/index.html#hud")]);
  pruef(!jsFehler.length, "Keine Skriptfehler " + jsFehler.slice(0, 5).join("; "));
  pruef(!fehlt.length, "Alle Dateien vorhanden " + [...new Set(fehlt)].join(", "));
  pruef(!fremd.size, "Keine Anfragen an fremde Server " + [...fremd].slice(0, 3).join(", "));
} catch (e) { pruef(false, "Abbruch: " + String(e.message).split("\n")[0]); }
await browser.close(); server.closeAllConnections?.(); server.close();
if (funde.length) { fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "ergebnis", "auswahl.md"), "## Auswahl und English Club\n\n" + funde.map((f) => "- " + f).join("\n") + "\n"); process.exitCode = 1; }
else console.log("Alles in Ordnung");
