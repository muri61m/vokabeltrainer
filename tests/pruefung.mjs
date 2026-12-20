// Automatische Prüfung des VokabelTrainers in einem Browser.
// Aufruf: node tests/pruefung.mjs <chromium|firefox|webkit> <pc|samsung|schmal|iphone>
// Ohne BASE_URL startet ein kleiner Server für die Dateien dieses Ordners; mit BASE_URL wird die Live-Seite geprüft.
// Die Sprachausgabe wird simuliert: geprüft wird, was die App an das Gerät schickt und wie sie auf Ausfälle reagiert.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const pw = require("playwright");

const BROWSER = process.argv[2] || "chromium";
const PROFIL = process.argv[3] || "pc";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
const note = (status, name, detail = "") => { results.push({ status, name, detail }); console.log(`${status.padEnd(5)} ${name}${detail ? " – " + detail : ""}`); };
const check = (cond, name, detail = "") => note(cond ? "OK" : "FEHL", name, detail);

// ---------- kleiner Server ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
let server = null, BASE = process.env.BASE_URL || "";
if (!BASE) {
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end("nicht gefunden"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  BASE = `http://127.0.0.1:${server.address().port}/`;
}
const URL_APP = BASE.replace(/\/?$/, "/") + "index.html";

// ---------- Gerät ----------
const SAMSUNG_UA = "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
function contextOptions() {
  if (PROFIL === "samsung") return { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: SAMSUNG_UA };
  if (PROFIL === "iphone") return { ...pw.devices["iPhone 13"] };
  if (PROFIL === "schmal") return { viewport: { width: 360, height: 780 } };
  return { viewport: { width: 1280, height: 800 } };
}
const browserType = pw[BROWSER];
const launchArgs = BROWSER === "chromium" ? { args: ["--autoplay-policy=no-user-gesture-required", ...(process.getuid && process.getuid() === 0 ? ["--no-sandbox"] : [])] } : {};
const browser = await browserType.launch(launchArgs);
console.log(`Prüfung: ${BROWSER} · ${PROFIL} · ${URL_APP} · ${browser.version()}`);

// ---------- simulierte Sprachausgabe ----------
function mockSpeech(mode) {
  window.confirm = () => true;
  const log = []; window.__tts = log; window.__beeps = 0;
  try { const o = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { if (v === 660) window.__beeps++; return o.call(this, v, t); }; } catch (_) {}
  if (mode === "real") return;
  if (mode === "noapi") {
    try { delete window.speechSynthesis; } catch (_) {}
    try { delete Window.prototype.speechSynthesis; } catch (_) {}
    try { delete window.SpeechSynthesisUtterance; } catch (_) {}
    return;
  }
  const voices = [{ name: "Test EN", lang: "en-GB", localService: true, voiceURI: "en" }, { name: "Test EN US", lang: "en-US", localService: true, voiceURI: "enus" }, { name: "Test DE", lang: "de-DE", localService: true, default: true, voiceURI: "de" }];
  const ss = { speaking: false, pending: false, paused: false, onvoiceschanged: null, cur: null,
    getVoices: () => voices,
    speak(u) {
      if (!String(u.text).trim()) return;
      log.push({ text: String(u.text).slice(0, 60), lang: u.lang, voice: u.voice ? u.voice.name : null });
      if (mode === "blocked") return;
      if (mode === "voicefail" && u.voice) { setTimeout(() => u.onerror && u.onerror({ error: "synthesis-failed" }), 30); return; }
      this.speaking = true; this.cur = u;
      setTimeout(() => { if (this.cur !== u) return; u.onstart && u.onstart({}); setTimeout(() => { if (this.cur !== u) return; this.speaking = false; this.cur = null; u.onend && u.onend({}); }, 300); }, 30);
    },
    cancel() { const u = this.cur; this.cur = null; this.speaking = false; if (u) setTimeout(() => u.onerror && u.onerror({ error: "interrupted" }), 0); },
    pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, "speechSynthesis", { value: ss, configurable: true, writable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.lang = ""; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1; } };
}

async function openApp(mode = "normal", ctxExtra = {}) {
  const ctx = await browser.newContext({ ...contextOptions(), ...ctxExtra });
  await ctx.addInitScript(mockSpeech, mode);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL_APP, { waitUntil: "load" });
  await page.waitForTimeout(800);
  const vp = page.viewportSize() || { width: 400, height: 800 };
  await page.mouse.click(Math.round(vp.width / 2), Math.round(vp.height / 2)); // Startbild antippen
  await page.waitForTimeout(1800);
  return { ctx, page, errors };
}
const errorBanner = (page) => page.evaluate(() => { const b = document.getElementById("runtime-error-banner"); return b && !b.classList.contains("hidden") ? document.getElementById("runtime-error-text").textContent : ""; });
const noHScroll = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= document.documentElement.clientWidth + 2);
const ttsState = (page) => page.evaluate(() => ({ log: (window.__tts || []).slice(), beeps: window.__beeps || 0, banner: !!document.querySelector("#vt-tts-help:not([hidden])"), rec: window.vtTts ? window.vtTts.log.map((r) => r.voice + ": " + r.result) : [] }));
async function voiceTest(page, lang) {
  await page.evaluate(() => document.getElementById("btn-voices").click());
  await page.waitForTimeout(300);
  await page.evaluate((l) => document.getElementById(l === "de" ? "v-de-test" : "v-en-test").click(), lang);
}
async function step(name, fn) {
  try { await fn(); } catch (e) { note("FEHL", name, "Abbruch: " + String((e && e.message) || e).split("\n")[0].slice(0, 200)); }
}

// 1) Start, Bereiche, Layout
await step("Start und Bereiche", async () => {
  const { ctx, page, errors } = await openApp("normal");
  check(await page.evaluate(() => !!document.getElementById("app-nav")), "App startet", await page.title());
  check(!(await errorBanner(page)), "Keine Fehlermeldung beim Start", await errorBanner(page));
  check(await noHScroll(page), "Startseite passt in die Breite (kein seitliches Wischen)");
  await page.evaluate(() => document.getElementById("unilink").click());
  await page.waitForTimeout(1000);
  check(await page.evaluate(() => document.body.classList.contains("ud-open") && /Uni-Start/.test(document.body.innerText)), "Uni-Start öffnet");
  check(await noHScroll(page), "Uni-Start passt in die Breite");
  await page.evaluate(() => document.getElementById("btn-w-a12").click());
  await page.waitForTimeout(1000);
  check(await page.evaluate(() => document.body.classList.contains("course-open") && /LEKTION STARTEN/i.test(document.body.innerText)), "Lernpfad öffnet");
  check(await noHScroll(page), "Lernpfad passt in die Breite");
  await page.evaluate(() => { const b = [...document.querySelectorAll("#app-nav button")].find((x) => x.innerText.trim() === "Üben"); b && b.click(); });
  await page.waitForTimeout(1000);
  check(await page.evaluate(() => !document.body.classList.contains("course-open") && /Heute lernen/i.test(document.body.innerText)), "Zurück zu „Üben“");
  check(errors.length === 0 && !(await errorBanner(page)), "Keine Skriptfehler in den Bereichen", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 2) Selbsttest der App
await step("Selbsttest", async () => {
  const { ctx, page, errors } = await openApp("normal");
  const rows = await page.evaluate(() => { const r = runDiagnostics(); return (r && r.rows) || r || []; });
  const count = (s) => rows.filter((r) => r.status === s).length;
  const red = rows.filter((r) => r.status === "fail").map((r) => r.grp + ": " + r.name + " (" + r.detail + ")");
  check(rows.length > 40 && red.length === 0, "Selbsttest ohne rote Zeilen", `${rows.length} Zeilen · grün ${count("ok")} · gelb ${count("warn")} · Info ${count("info")}` + (red.length ? " · ROT: " + red.join("; ").slice(0, 400) : ""));
  const warn = rows.filter((r) => r.status === "warn").map((r) => r.name + " (" + r.detail + ")");
  if (warn.length) note("INFO", "Gelbe Zeilen im Selbsttest", warn.join("; ").slice(0, 400));
  check(errors.length === 0, "Keine Skriptfehler beim Selbsttest", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 3) Sprachausgabe: Englisch und Deutsch
await step("Sprachausgabe", async () => {
  const { ctx, page, errors } = await openApp("normal");
  await voiceTest(page, "en"); await page.waitForTimeout(900);
  let s = await ttsState(page);
  check(s.log.length === 1 && s.log[0].lang === "en-GB" && s.log[0].voice === "Test EN" && !s.banner, "Englisch: britische Stimme wird angesprochen", JSON.stringify(s.log[0] || null));
  await page.evaluate(() => document.getElementById("v-de-test").click()); await page.waitForTimeout(900);
  s = await ttsState(page);
  check(s.log.length === 2 && s.log[1].lang === "de-DE" && s.log[1].voice === "Test DE", "Deutsch: deutsche Stimme wird angesprochen", JSON.stringify(s.log[1] || null));
  check(s.beeps === 0 && !s.banner, "Kein Ersatz-Piepton, kein Hinweis bei funktionierender Stimme");
  await page.evaluate(() => { closeModal(); document.getElementById("unilink").click(); });
  await page.waitForTimeout(900);
  const n0 = (await ttsState(page)).log.length;
  const clicked = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /Anhören/.test(x.innerText)); if (b) b.click(); return !!b; });
  await page.waitForTimeout(900);
  s = await ttsState(page);
  check(clicked && s.log.length > n0 && /^en/i.test(s.log[s.log.length - 1].lang), "Uni-Start: „Anhören“ spricht Englisch", JSON.stringify(s.log[s.log.length - 1] || null));
  check(errors.length === 0, "Keine Skriptfehler bei der Sprachausgabe", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 4) Stimme fällt aus -> zweiter Versuch mit Standardstimme
await step("Stimme fällt aus", async () => {
  const { ctx, page, errors } = await openApp("voicefail");
  await voiceTest(page, "en"); await page.waitForTimeout(1200);
  const s = await ttsState(page);
  check(s.log.length === 2 && s.log[0].voice === "Test EN" && s.log[1].voice === null && !s.banner && s.beeps === 0, "Defekte Stimme: App wiederholt automatisch mit der Standardstimme", s.rec.join(" → "));
  check(await page.evaluate(() => localStorage.getItem("vt_tts_novoice_en") === "1"), "Die App merkt sich das für die nächsten Male");
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 5) Stimme startet nicht (z. B. iPhone ohne Freigabe) -> Hinweis + Ton-Check
await step("Stimme startet nicht", async () => {
  const { ctx, page, errors } = await openApp("blocked");
  await voiceTest(page, "en");
  const shown = await page.waitForFunction(() => !!document.querySelector("#vt-tts-help:not([hidden])"), null, { timeout: 15000 }).then(() => true, () => false);
  check(shown, "Bleibt die Stimme stumm, erscheint ein Hinweis", (await ttsState(page)).rec.join(" → "));
  if (shown) {
    await page.evaluate(() => document.querySelector('#vt-tts-help [data-tts="check"]').click());
    await page.waitForTimeout(400);
    const body = await page.evaluate(() => document.getElementById("modal-title").textContent + " | " + document.getElementById("modal-body").innerText);
    check(/Ton-Check/.test(body) && /Englisch \(2\)/.test(body) && /Wenn du nichts hörst/.test(body), "Der Hinweis öffnet den Ton-Check mit Geräte-Hilfe");
  }
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 6) Browser ohne Sprachausgabe
await step("Ohne Sprachausgabe", async () => {
  const { ctx, page, errors } = await openApp("noapi");
  const gone = await page.evaluate(() => !("speechSynthesis" in window));
  if (!gone) { note("INFO", "Ohne Sprachausgabe", "Dieser Browser lässt die Sprachausgabe nicht entfernen – Fall übersprungen"); await ctx.close(); return; }
  await voiceTest(page, "en"); await page.waitForTimeout(700);
  const s = await ttsState(page);
  check(s.banner, "Ohne Sprachausgabe: sofort ein Hinweis statt Stille");
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 7) Ton-Check selbst
await step("Ton-Check", async () => {
  const { ctx, page, errors } = await openApp("normal");
  await page.evaluate(() => openTtsCheck()); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById("ttc-en-b").click()); await page.waitForTimeout(1500);
  const en = await page.evaluate(() => document.getElementById("ttc-en").innerText);
  check(/✅/.test(en), "Ton-Check: Englisch-Test meldet Erfolg", en.split("\n")[0]);
  await page.evaluate(() => document.getElementById("ttc-copy").click()); await page.waitForTimeout(500);
  const rep = await page.evaluate(() => document.getElementById("ttc-text").value);
  check(/VokabelTrainer – Ton-Check/.test(rep) && /EN 2 · DE 1/.test(rep), "Ton-Check: Bericht wird erstellt");
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 8) Einstellungen bleiben nach dem Neuladen erhalten
await step("Speichern", async () => {
  const { ctx, page, errors } = await openApp("normal");
  await page.evaluate(() => setMuted(true));
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500);
  const muted = await page.evaluate(() => window.vtMuted === true);
  check(muted, "Einstellung (Ton aus) bleibt nach dem Neuladen gespeichert");
  await page.evaluate(() => setMuted(false));
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 9) Offline (nur Chromium: Service Worker lässt sich hier zuverlässig prüfen)
if (BROWSER === "chromium") await step("Offline", async () => {
  const { ctx, page, errors } = await openApp("normal");
  const sw = await page.evaluate(async () => { if (!("serviceWorker" in navigator)) return "fehlt"; const r = await Promise.race([navigator.serviceWorker.ready.then(() => "bereit"), new Promise((res) => setTimeout(() => res("zeitüberschreitung"), 15000))]); return r; });
  check(sw === "bereit", "Offline-Dienst ist aktiv", sw);
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(2000);
  check(await page.evaluate(() => !!document.getElementById("app-nav")), "App startet ohne Internet");
  await ctx.setOffline(false);
  check(errors.length === 0, "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

await browser.close();
if (server) server.close();

// ---------- Ergebnis ----------
const fails = results.filter((r) => r.status === "FEHL");
const oks = results.filter((r) => r.status === "OK");
console.log(`\nErgebnis: ${oks.length} OK, ${fails.length} FEHL`);
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
if (process.env.GITHUB_STEP_SUMMARY) {
  const icon = { OK: "✅", FEHL: "❌", INFO: "ℹ️" };
  const md = [`### ${fails.length ? "❌" : "✅"} ${BROWSER} · ${PROFIL}`, "", `${oks.length} bestanden, ${fails.length} fehlgeschlagen`, "", "| | Prüfung | Details |", "|---|---|---|",
    ...results.map((r) => `| ${icon[r.status] || ""} | ${esc(r.name)} | ${esc(r.detail).slice(0, 300)} |`), ""].join("\n");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
}
if (process.env.GITHUB_ACTIONS) for (const f of fails) console.log(`::error title=${BROWSER} ${PROFIL}: ${f.name.replace(/[:,\n]/g, " ")}::${(f.detail || "fehlgeschlagen").replace(/\n/g, " ").slice(0, 300)}`);
process.exit(fails.length ? 1 : 0);
