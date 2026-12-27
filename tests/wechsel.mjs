// Wechsel zwischen allen Bereichen des VokabelTrainers (index.html): von jeder Übung und jedem Bereich in jeden anderen.
// Nach jedem Wechsel muss etwas zu sehen und anzutippen sein (keine leere Seite), nichts darf seitlich herausragen und
// kein Skriptfehler auftreten. Anlass: „Paare“ füllt den Bildschirm und verdeckte jeden anderen Bereich (Version 39 und 40).
// Aufruf: node tests/wechsel.mjs [datei.html]
// Rückgabe: 0 = in Ordnung · 1 = Funde
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { bericht } from "./bericht.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const D = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "index.html"));
const srv = http.createServer((q, r) => { if (!/index\.html$/.test(new URL(q.url, "http://x").pathname)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); fs.createReadStream(D).pipe(r); }); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); srv.unref();
const b = await chromium.launch(), funde = new Map(), melde = (art, wo) => { if (!funde.has(art)) funde.set(art, []); funde.get(art).push(wo); }; let n = 0;
// je Ansicht (normal, einfach) und Bildschirm ein Durchlauf
const eine = async ([name, w, h, einfach]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", serviceWorkers: "block" }), p = await c.newPage(); let ort = "Start";
  p.on("pageerror", (e) => melde("Skriptfehler: " + e.message, `${name}: ${ort}`));
  await p.addInitScript(() => { window.confirm = () => true; window.alert = () => {}; const v = [{ name: "EN", lang: "en-GB", localService: true, voiceURI: "e", default: true }, { name: "DE", lang: "de-DE", localService: true, voiceURI: "d" }]; Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speaking: false, pending: false, paused: false, getVoices: () => v, speak(u) { setTimeout(() => { u.onstart?.({}); setTimeout(() => u.onend?.({}), 3); }, 3); }, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?direkt`); await p.waitForFunction(() => window.vtCourse && document.querySelector(".mode-pill")); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById("splash")?.click()); await p.waitForTimeout(600);
  await p.exposeFunction("vtOrt", (x) => { ort = x; });
  const r = await p.evaluate(async (einfach) => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), out = []; let n = 0;
    if (einfach) vtAnsicht("einfach"); else vtAnsicht("alle");
    const kurs = ["uni", "phrasebook", "course", "library", "week", "practice", "tests", "stats", "profile", "placement", "tutor"], nav = () => document.querySelector('#app-nav [data-nav="practice"]').click();
    const Z = Object.fromEntries([...kurs.map((k) => ["Kurs " + k, () => vtCourse.open(k)]), ["Heute", () => vtHeute()], ["Schalter", () => openSchalter()], ["Spickzettel", () => vtSchZettel()], ["Statistik", () => openStats()], ["Knopf Üben", nav], ["andere Übung", () => { S.mode = "quiz"; startSession(RUBRICS[2].id); }], ["Zurück-Taste", () => history.back()]]);
    // Die Übungen starten auf dem Weg, den auch der Knopf nimmt; „Paare“ füllt dabei den Bildschirm
    const Q = Object.fromEntries([...Object.keys(MODES).map((m) => ["Übung " + m, () => { const k = document.querySelector(`.mode-pill[data-mode="${m}"]`); if (k) k.click(); else { S.mode = m; startSession(RUBRICS[1].id); } }]), ...kurs.slice(0, 5).map((k) => ["Kurs " + k, () => vtCourse.open(k)]), ["Heute", () => vtHeute()], ["Schalter", () => openSchalter()]]);
    const seh = (e) => { const q = e.getBoundingClientRect(); return q.width > 2 && q.height > 2 && getComputedStyle(e).visibility !== "hidden"; };
    // Fenster (Statistik, Mein Weg, Spickzettel) liegen über der Übung, sie müssen aber wirklich oben liegen
    const oben = () => { const m = document.getElementById("modal"); return !m.classList.contains("hidden") && m.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)); };
    const reste = () => ["paare-voll", "sb-focus"].filter((k) => document.body.classList.contains(k) && !(k === "sb-focus" && S.mode === "satzbau" && !document.body.matches(".heute-offen,.course-open")) && !oben());
    for (const [q, von] of Object.entries(Q)) for (const [z, nach] of Object.entries(Z)) {
      if (q === z) continue;
      // Zurück-Taste: nur dort, wo die App einen eigenen Schritt gemerkt hat (sonst verlässt sie die Seite wie jede andere)
      if (z === "Zurück-Taste" && !einfach && q !== "Übung match") continue; await vtOrt(q + " → " + z); n++;
      try { closeModal(); von(); await w(4); nach(); await w(z === "Zurück-Taste" ? 40 : 12); } catch (e) { out.push(["Wurf: " + e.message, q + " → " + z]); continue; }
      const k = [...document.querySelectorAll("button,input,select")].filter(seh), t = document.body.innerText.trim().length;
      if (!k.length || t < 20) out.push(["leere Seite", q + " → " + z]);
      if (!(z === "Zurück-Taste" && !einfach) && reste().length) out.push(["Vollbild bleibt stehen", q + " → " + z]);
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push(["ragt seitlich heraus", q + " → " + z]);
      const f = document.getElementById("runtime-error-banner"); if (f && !f.classList.contains("hidden")) { out.push(["Fehlerleiste: " + f.innerText.slice(0, 80), q + " → " + z]); f.classList.add("hidden"); }
    }
    return [n, out];
  }, einfach);
  n += r[0]; for (const [a, wo] of r[1]) melde(a, `${name}: ${wo}`); await c.close();
};
await Promise.all([["Handy", 360, 780, false], ["Handy, einfache Ansicht", 360, 780, true], ["PC", 1366, 768, false]].map((x) => eine(x).catch((e) => melde("Abbruch: " + e.message.split("\n")[0], x[0])))); await b.close();
const zeilen = [...funde].map(([a, w]) => `FEHL  ${a} · ${w.length}× · zum Beispiel ${w.slice(0, 4).join(" | ")}`); zeilen.forEach((z) => console.log(z));
const satz = `${n} Wechsel zwischen Übungen und Bereichen geprüft, ${zeilen.length} FEHL`; console.log("Ergebnis: " + satz); bericht("Wechsel zwischen Bereichen", zeilen, satz); process.exit(zeilen.length ? 1 : 0);
