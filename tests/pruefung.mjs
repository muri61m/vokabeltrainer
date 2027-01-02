// Automatische Prüfung des VokabelTrainers in einem Browser.
// Aufruf: node tests/pruefung.mjs <chromium|firefox|webkit> <pc|samsung|schmal|iphone>
// Ohne BASE_URL startet ein kleiner Server für die Dateien dieses Ordners; mit BASE_URL wird die Live-Seite geprüft.
// Die Sprachausgabe wird simuliert: geprüft wird, was die App an das Gerät schickt und wie sie auf Ausfälle reagiert.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modiTest } from "./modi.mjs";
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
const URL_APP = BASE.replace(/\/?$/, "/") + "index.html?direkt";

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

async function openApp(mode = "normal", ctxExtra = {}, ansicht = "alle") {
  const ctx = await browser.newContext({ ...contextOptions(), ...ctxExtra });
  if (ansicht) await ctx.addInitScript((a) => { window.__vtAnsicht = a; }, ansicht); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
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
  // Gelb bei Lerninhalten (Rechtschreibung, Grammatik, Übersetzung, Beispielsätze, Kurs) zählt hier als Fehler,
  // gelb bei Technik (z. B. Startzeit auf langsamen Geräten) nur als Hinweis.
  const INHALT = new Set(["Daten", "Sätze", "Grammatik", "Antworten", "Kurs", "Tutor", "Uni-Start", "Sprache"]);
  const gelbInhalt = rows.filter((r) => r.status === "warn" && INHALT.has(r.grp)).map((r) => r.grp + ": " + r.name + " (" + r.detail + ")");
  const neu = ["Grammatikmuster in englischen Sätzen", "Grammatikmuster in deutschen Sätzen", "Übersetzung passt zum Satz (Zahlen, Zahlwörter, Frage, Verneinung)", "Deutsche Grammatik- und Übersetzungsregeln: Testsätze richtig bewertet", "Behobene Fehler kommen nicht zurück („Nie wieder“-Liste)"];
  const fehlt = neu.filter((n) => !rows.some((r) => r.name === n));
  check(fehlt.length === 0, "Sprachprüfung vollständig gelaufen (Grammatik Englisch und Deutsch, Übersetzung, Testsätze)", fehlt.length ? "fehlt: " + fehlt.join("; ") : rows.filter((r) => r.grp === "Sprache").length + " Zeilen der Gruppe Sprache");
  check(gelbInhalt.length === 0, "Lerninhalt ohne Auffälligkeiten (Rechtschreibung, Grammatik, Übersetzung, Beispielsätze)", gelbInhalt.length ? gelbInhalt.join("; ").slice(0, 3000) : rows.filter((r) => INHALT.has(r.grp)).length + " Inhaltsprüfungen grün");
  const warn = rows.filter((r) => r.status === "warn" && !INHALT.has(r.grp)).map((r) => r.name + " (" + r.detail + ")");
  if (warn.length) note("INFO", "Gelbe Zeilen im Selbsttest (Technik)", warn.join("; ").slice(0, 400));
  // Geöffneter Selbsttest: Version oben, rote und gelbe Zeilen zuerst, Anzeige am Menü zeigt dasselbe Ergebnis
  await page.evaluate(() => openDiagnostics()); await page.waitForTimeout(400);
  const dg = await page.evaluate(() => ({ ver: (document.getElementById("diag-ver") || {}).textContent || "", top: (document.getElementById("diag-top") || {}).innerText || "", menu: (document.getElementById("btn-diag") || {}).textContent || "", n: window.__diagLast && window.__diagLast.counts, v: typeof VT_NEU !== "undefined" ? VT_NEU.length : 0 }));
  check(dg.v > 0 && dg.ver.includes("Version " + dg.v + " · Stand"), "Selbsttest zeigt oben die Version der App", dg.ver);
  const menuOk = !!dg.n && (dg.n.fail ? dg.menu.includes(dg.n.fail + " Fehler") : dg.n.warn ? dg.menu.includes(dg.n.warn + " Hinweis") : /✅/.test(dg.menu));
  check(menuOk && /Zuerst ansehen|Keine roten oder gelben/.test(dg.top), "Selbsttest: Auffälliges steht oben, Anzeige am Menü stimmt mit dem Fenster überein", (dg.menu + " · " + dg.top.replace(/\s+/g, " ")).slice(0, 140));
  // „Nie wieder“: Ein schon behobener Fehler wird (nur im Speicher dieses Tests) wieder eingesetzt, der Selbsttest muss rot melden
  const nie = await page.evaluate(() => {
    if (typeof VT_NIE_WIEDER === "undefined" || !VT_NIE_WIEDER.length) return { n: 0 };
    const k = Object.keys(DB.examples)[0], alt = DB.examples[k][1], fehl = VT_NIE_WIEDER[0][0];
    DB.examples[k][1] = "Test: " + fehl;
    const row = runDiagnostics({ lang: "fresh" }).rows.find((r) => /Nie wieder/.test(r.name));
    DB.examples[k][1] = alt;
    const back = runDiagnostics({ lang: "fresh" }).rows.find((r) => /Nie wieder/.test(r.name));
    return { n: VT_NIE_WIEDER.length, fehl, st: row && row.status, detail: row ? row.detail : "", back: back && back.status };
  });
  check(nie.n >= 20 && nie.st === "fail" && nie.detail.includes(nie.fehl) && nie.back === "ok", "„Nie wieder“-Liste: ein schon behobener Fehler wird sofort rot gemeldet", nie.n ? nie.n + " Einträge · " + String(nie.detail).slice(0, 140) : "Liste fehlt");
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

// 9) Alle Übungsmodi durchspielen (richtige/falsche Antwort, dann Zufallsklicks)
await step("Übungsmodi", async () => {
  const { ctx, page, errors } = await openApp("normal");
  const seed = Number(process.env.MODI_SEED || 7), schritte = Number(process.env.MODI_SCHRITTE || 12);
  note("INFO", "Übungsmodi: Startwert der Zufallsklicks", `Startwert ${seed}, ${schritte} Aktionen je Modus (MODI_SEED / MODI_SCHRITTE)`);
  await modiTest(page, { check, note, errors, seed, schritte });
  await ctx.close();
});

// 10) Fehler melden: speichern, Liste, Datei, löschen
await step("Fehler melden", async () => {
  const { ctx, page, errors } = await openApp("normal", { acceptDownloads: true });
  await page.evaluate(() => { const a = [...document.querySelectorAll("button.mode-cat")].find((b) => b.innerText.trim() === "Alle"); if (a) a.click(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const b = [...document.querySelectorAll("button.mode-pill")].find((x) => /Schreiben/.test(x.innerText)); if (b) b.click(); });
  await page.waitForTimeout(600);
  await page.fill("#answer", "qqqq"); await page.press("#answer", "Enter"); await page.waitForTimeout(300);
  const karte = await page.evaluate(() => current().en);
  const knopf = await page.evaluate(() => { const b = [...document.querySelectorAll("#vt-fix-aud button")].find((x) => /Fehler\?/.test(x.textContent)); if (b) b.click(); return !!b; });
  check(knopf, "Nach einem Fehler gibt es „⚑ Fehler?“");
  await page.waitForTimeout(300);
  await page.click("#rep-save"); await page.waitForTimeout(200);
  check(await page.evaluate(() => window.vtReports().length === 0), "Leere Meldung wird nicht gespeichert");
  await page.check('.rep-k[value="graded"]'); await page.fill("#rep-note", "Prüfung 1 2 3"); await page.click("#rep-save"); await page.waitForTimeout(300);
  const r = await page.evaluate(() => window.vtReports());
  check(r.length === 1 && r[0].en === karte && r[0].typed === "qqqq" && r[0].kinds[0] === "graded", "Meldung mit Karte und Eingabe gespeichert", r[0] ? r[0].de + " – " + r[0].en : "keine");
  // Gemeldete Karte macht Pause: Fenster, aus der Runde, nicht fällig, nicht in neuen Runden
  const pf = await page.evaluate(() => ({ t: document.getElementById("modal-title").textContent, ok: !!document.getElementById("pause-ok") }));
  check(pf.ok && /pausiert/.test(pf.t), "Nach dem Melden erscheint das Fenster „Karte pausiert“", pf.t);
  await page.click("#pause-ok"); await page.waitForTimeout(400);
  const ps = await page.evaluate(() => {
    const r = window.vtReports()[0], p = ALL.find((x) => makePairId(x) === r.id), nach = S.queue.slice(S.idx).some((x) => makePairId(x) === r.id);
    const alt = srsMap[r.id]; srsMap[r.id] = { level: 1, nextDue: 1, errors: 1 }; const due = isDue(p);
    startSession(p.rubric); const runde = S.queue.some((x) => makePairId(x) === r.id), n = S.queue.length;
    if (alt) srsMap[r.id] = alt; else delete srsMap[r.id];
    return { paused: vtPaused(p), nach, due, runde, n };
  });
  check(ps.paused && !ps.nach && !ps.due && !ps.runde && ps.n > 0, "Gemeldete Karte kommt nicht mehr dran (laufende Runde, Fällige, neue Runde)", JSON.stringify(ps));
  const pe = await page.evaluate(() => {
    const r = window.vtReports()[0], p = ALL.find((x) => makePairId(x) === r.id), z = (d) => new Date(Date.parse(r.t) + d).toISOString().slice(0, 16) + "Z", o = {};
    const mit = (f) => { __pause.ids = null; const x = f(); __pause.ids = null; return x; };
    VT_GEPRUEFT.unshift([r.id, z(-3600000), "stimmt"]); o.vorher = mit(() => vtPaused(p)); VT_GEPRUEFT.shift();
    VT_GEPRUEFT.unshift([r.id, z(3600000), "korrigiert"]); o.nachher = mit(() => vtPaused(p)); vtRepNews(); o.leiste = (document.getElementById("vt-rep-news") || {}).innerText || ""; VT_GEPRUEFT.shift();
    const l = document.getElementById("vt-rep-news"); if (l) l.remove();
    const a = vtReports(), t = a[0].t; a[0].t = new Date(Date.now() - 15 * 864e5).toISOString(); vtSaveReports(a); o.alt = vtPaused(p); a[0].t = t; vtSaveReports(a); o.wieder = vtPaused(p);
    return o;
  });
  check(pe.vorher && !pe.nachher && /geprüft/.test(pe.leiste) && /korrigiert/.test(pe.leiste) && !pe.alt && pe.wieder, "Pause endet nach der Prüfung (mit Hinweis) und spätestens nach 14 Tagen", JSON.stringify(pe).slice(0, 220));
  // Tagesplan und die übrigen Kartenquellen: Eine pausierte Karte darf nichts blockieren und nirgends auftauchen
  const pp = await page.evaluate(() => {
    const sich = JSON.stringify(srsMap), alt = vtReports(), modus = S.mode, tag = (p) => ({ t: new Date().toISOString(), id: makePairId(p), de: p.de, en: p.en, kinds: ["trans"], pause: true }), o = {};
    for (const k in srsMap) delete srsMap[k]; vtSaveReports([]);
    const a = vtNewOrder().filter((p) => byLevel([p]).length).slice(0, 6), x = a[0], xid = makePairId(x), hat = (l) => l.some((p) => makePairId(p) === xid);
    o.neuVorher = hat(vtNewCandidates(1)); vtSaveReports([tag(x)]); o.neu = hat(vtNewCandidates(5));
    srsMap[xid] = { level: 1, nextDue: 1, errors: 1, wrong: 9 }; const st = vtPlanState(); o.faellig = hat(st.dueLeft); o.schritt = st.step; o.problem = hat(vtProblemWords());
    vtSaveReports([]); S.mode = "cards"; startSession("all_mixed", a); o.rundeVorher = hat(S.pool); vtSaveReports([tag(x)]); vtDropFromRound(xid); o.runde = hat(S.pool) || hat(S.queue);
    const zukunft = tag(x); zukunft.t = new Date(Date.now() + 864e5).toISOString(); vtSaveReports([zukunft]); o.uhr = vtPaused(x);
    for (const k in srsMap) delete srsMap[k]; Object.assign(srsMap, JSON.parse(sich)); vtSaveReports(alt); S.mode = modus; return o;
  });
  check(pp.neuVorher && !pp.neu && !pp.faellig && pp.schritt !== "due" && !pp.problem && pp.rundeVorher && !pp.runde && !pp.uhr, "Pausierte Karte hält den Tagesplan nicht auf (fällig, neu, Problemwörter, Runde)", JSON.stringify(pp));
  await page.click("#btn-report"); await page.waitForTimeout(300);
  check(await page.evaluate(() => /Fehler melden/.test(document.getElementById("modal-title").textContent)), "„⚑ Melden“ oben in der Übung öffnet das Meldefenster");
  check(await page.evaluate(() => !!document.getElementById("rep-gh")), "Meldefenster bietet „Speichern und auf GitHub melden“");
  await page.click("#rep-cancel"); await page.waitForTimeout(300);
  await page.evaluate(() => openReportList()); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelectorAll("#rep-list .panel").length === 1), "Liste der Meldungen");
  // „Auf GitHub melden“: Link wird nur gebaut und abgefangen, github.com wird im Test nicht aufgerufen
  const gh = await page.evaluate(() => {
    window.__vtOpened = ""; window.vtOpenExternal = (u) => { window.__vtOpened = u; };
    const b = [...document.querySelectorAll("#rep-list button")].find((x) => /GitHub/.test(x.textContent)); if (b) b.click();
    return { has: !!b, url: window.__vtOpened, want: typeof vtIssueUrl === "function" ? vtIssueUrl(window.vtReports()[0]) : "" };
  });
  const ghText = (() => { try { return decodeURIComponent(gh.url); } catch (_) { return ""; } })();
  check(gh.has && gh.url === gh.want && gh.url.startsWith("https://github.com/muri61m/vokabeltrainer/issues/new?") && /[?&]labels=meldung$/.test(gh.url) && ghText.includes(karte) && ghText.includes("qqqq"),
    "„Auf GitHub melden“ öffnet eine vorausgefüllte Meldung mit Kennzeichnung „meldung“", gh.url.slice(0, 100));
  const dl = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
  await page.click("#rep-file"); const d = await dl;
  let txt = ""; if (d) { try { txt = fs.readFileSync(await d.path(), "utf8"); } catch (_) {} }
  check(/gemeldete Fehler \(1\)/.test(txt) && txt.includes(karte), "Meldungen als Datei speichern", d ? d.suggestedFilename() : "kein Download");
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2000);
  check(await page.evaluate(() => window.vtReports().length === 1), "Meldung bleibt nach dem Neuladen erhalten");
  const frei = await page.evaluate(() => {
    const p = ALL.find((x) => makePairId(x) === window.vtReports()[0].id), vor = vtPaused(p);
    openReportList(); const b = [...document.querySelectorAll("#rep-list button")].find((x) => /Wieder üben/.test(x.textContent)); if (b) b.click();
    const nach = vtPaused(p); dismissModal(); return { vor, knopf: !!b, nach };
  });
  check(frei.vor && frei.knopf && !frei.nach, "Pause bleibt nach dem Neuladen und lässt sich mit „▶ Wieder üben“ beenden", JSON.stringify(frei));
  // Dieselbe Antwort zweimal bei derselben Karte nicht anerkannt: einmal „⚑ Melden“ anbieten, mit dieser Karte
  { const vp = page.viewportSize() || { width: 400, height: 800 }; await page.mouse.click(Math.round(vp.width / 2), Math.round(vp.height / 2)); await page.waitForTimeout(1800); } // Startbild antippen
  await page.evaluate(() => { const a = [...document.querySelectorAll("button.mode-cat")].find((b) => b.innerText.trim() === "Alle"); if (a) a.click(); });
  await page.waitForTimeout(200);
  await page.evaluate(() => { const b = [...document.querySelectorAll("button.mode-pill")].find((x) => /Schreiben/.test(x.innerText)); if (b) b.click(); });
  await page.waitForTimeout(600);
  const k2 = await page.evaluate(() => current().en);
  await page.fill("#answer", "Blumenkohl xyz"); await page.press("#answer", "Enter"); await page.waitForTimeout(700);
  const nach1 = await page.evaluate(() => !!document.getElementById("vt-rej"));
  await page.evaluate(() => { S.locked = false; renderWrite(); }); await page.waitForTimeout(400);
  const gleich = await page.evaluate((k) => current().en === k, k2);
  await page.fill("#answer", "blumenkohl  xyz"); await page.press("#answer", "Enter"); await page.waitForTimeout(800);
  const leiste = await page.evaluate(() => (document.getElementById("vt-rej") || {}).innerText || "");
  check(!nach1 && gleich && /zweimal nicht anerkannt/.test(leiste) && /blumenkohl xyz/i.test(leiste), "Zweimal dieselbe Antwort abgelehnt: Hinweis „⚑ Melden“ erscheint (nach dem ersten Mal noch nicht)", leiste.replace(/\s+/g, " ").slice(0, 120));
  await page.evaluate(() => { const b = [...document.querySelectorAll("#vt-rej button")].find((x) => /Melden/.test(x.textContent)); if (b) b.click(); }); await page.waitForTimeout(400);
  const mf = await page.evaluate(() => ({ t: (document.getElementById("modal-title") || {}).textContent || "", s: (document.getElementById("rep-show") || {}).innerText || "" }));
  check(/Fehler melden/.test(mf.t) && mf.s.includes(k2), "Hinweis öffnet das Meldefenster mit dieser Karte", mf.s.replace(/\s+/g, " ").slice(0, 100));
  await page.click("#rep-cancel"); await page.waitForTimeout(200);
  const fremd = await page.evaluate(() => Object.keys(vtRoh).filter((k) => localStorage.getItem(k) !== vtRoh[k])).catch((e) => [e.message]); check(!fremd.length, "Eigenes Speichern gilt nicht als fremdes Fenster (kein grundloses Neuladen)", fremd.join(", "));
  check(errors.length === 0 && !(await errorBanner(page)), "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 10b) Neuigkeiten und Update-Hinweis: Stand im Menü, Liste, Leiste bei neuer Version, Hinweis nach dem Update
await step("Neuigkeiten", async () => {
  const { ctx, page, errors } = await openApp("normal");
  const st = await page.evaluate(() => ({ err: typeof vtNeuOk === "function" ? vtNeuOk() : "Funktion fehlt", stand: typeof vtNeuStand === "function" ? vtNeuStand() : "", menu: (document.getElementById("btn-news") || {}).textContent || "", first: typeof VT_NEU !== "undefined" && VT_NEU[0] ? VT_NEU[0][1] : "", v: typeof VT_NEU !== "undefined" ? VT_NEU.length : 0 }));
  check(!st.err, "Neuigkeiten-Liste ist gültig (Datum, Text, neueste oben)", st.err || "Stand " + st.stand);
  check(!!st.stand && st.menu.includes("Version " + st.v + " · Stand " + st.stand), "Menü zeigt Version und Stand der App", st.menu);
  const zeile = await page.evaluate(() => (document.getElementById("diag") || {}).textContent || "");
  check(zeile.includes("Version " + st.v + " vom " + st.stand), "Übungsseite zeigt unten die Version", zeile);
  check(!(await page.evaluate(() => !!document.querySelector(".vt-bar"))), "Beim ersten Start keine Update-Leiste");
  await page.evaluate(() => document.getElementById("btn-news").click()); await page.waitForTimeout(300);
  check(await page.evaluate((t) => /Neuigkeiten/.test(document.getElementById("modal-title").textContent) && document.getElementById("modal-body").textContent.includes(t), st.first), "„🆕 Neuigkeiten“ zeigt die Liste");
  await page.evaluate(() => document.getElementById("modal-close").click()); await page.waitForTimeout(200);
  // Der Offline-Dienst meldet: neue Version im Hintergrund geladen
  const viaSw = await page.evaluate(() => { if (!("serviceWorker" in navigator)) { vtShowUpdate(); return false; } navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "vt-update" } })); return true; });
  await page.waitForTimeout(300);
  const bar = await page.evaluate(() => { const b = document.getElementById("vt-upd"); return b ? b.innerText.replace(/\s+/g, " ") : ""; });
  check(/Neue Version/.test(bar) && /Jetzt neu laden/.test(bar) && /Später/.test(bar), "Neue Version: Leiste mit „Jetzt neu laden“" + (viaSw ? "" : " (ohne Offline-Dienst direkt aufgerufen)"), bar.slice(0, 90));
  check(await noHScroll(page), "Leiste passt in die Breite");
  await page.evaluate(() => { const b = [...document.querySelectorAll("#vt-upd button")].find((x) => /Später/.test(x.textContent)); if (b) b.click(); });
  check(!(await page.evaluate(() => !!document.getElementById("vt-upd"))), "„Später“ schließt die Leiste");
  // Nach dem Update: ein früherer Stand ist gespeichert → einmal „App aktualisiert“
  await page.evaluate(() => localStorage.setItem("vt_news_seen_v1", JSON.stringify(["2000-01-01", "alter Stand"])));
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2200);
  const done = await page.evaluate(() => { const b = document.getElementById("vt-upd-done"); return b ? b.innerText.replace(/\s+/g, " ") : ""; });
  check(/App aktualisiert/.test(done) && done.includes(st.stand), "Nach dem Update: Hinweis „App aktualisiert“ mit Stand", done.slice(0, 120));
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2000);
  check(!(await page.evaluate(() => !!document.getElementById("vt-upd-done"))), "Der Hinweis erscheint nur einmal");
  const fremd = await page.evaluate(() => Object.keys(vtRoh).filter((k) => localStorage.getItem(k) !== vtRoh[k])).catch((e) => [e.message]); check(!fremd.length, "Eigenes Speichern gilt nicht als fremdes Fenster (kein grundloses Neuladen)", fremd.join(", "));
  check(errors.length === 0 && !(await errorBanner(page)), "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// Schalter-Schnellkurs: Knopf, Runde ganz durchspielen, Lernstand, Fälligkeit, Sicherung, Spickzettel
await step("Schalter-Schnellkurs", async () => {
  const { ctx, page, errors } = await openApp("normal");
  await page.evaluate(() => { try { closeModal(); } catch (_) {} document.querySelector('#app-nav [data-nav="practice"]').click(); }); await page.waitForTimeout(300);
  await page.click("#btn-schalter"); await page.waitForTimeout(300);
  check(await page.evaluate(() => /Schalter-Schnellkurs/.test(document.getElementById("modal-title").textContent) && document.querySelectorAll("#sch-runden button").length === 4 && /Spickzettel/.test(document.getElementById("sch-start").textContent) && !!document.querySelector("#sch-ges button")), "Knopf „⚡ Schalter-Schnellkurs“ öffnet die Übersicht mit Spickzettel und Gesprächen");
  const alt = await page.evaluate(() => JSON.stringify(userStats.schalter || null));
  const r = await page.evaluate(() => {
    const b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {};
    userStats.schalter = {}; vtSchRunde(1); for (let i = 0; i < 7; i++) b(/Weiter/).click(); b(/Jetzt üben/).click();
    let n = 0, falsch = false; const erste = new Set();
    while (document.getElementById("sch-wahl") && n++ < 40) {
      const kn = [...document.querySelectorAll("#sch-wahl button")]; o.vier = kn.length === 4 && o.vier !== false;
      b(/Text zeigen/).click(); const t = document.querySelector("#sch-text [lang=en]").textContent, e = VT_SCH_FAELLE.find((x) => x.hoert.some((h) => h[0] === t));
      const richtig = kn.find((x) => x.textContent.includes(e.titel)), f = !falsch && kn.find((x) => x !== richtig); if (f) { falsch = e.id; }
      (f || richtig).click(); if (f) o.hilfe = !!document.querySelector("#modal-body mark"); b(/Antwort zeigen/).click(); o.loesung = document.getElementById("sch-lsg").textContent.includes(e.en) && o.loesung !== false; b(/Konnte ich/).click(); erste.add(e.id);
    }
    const st = userStats.schalter, h = vtSchTag(); o.n = n; o.ende = document.getElementById("modal-title").textContent; o.gelernt = Object.keys(st).length; o.wieder = n === 9; /* 4 neue Sätze je zweimal richtig, einer davon einmal falsch */ o.morgen = Object.values(st).every((x) => x.on === h + 1);
    o.faelligHeute = vtSchFaellig().length; st[falsch].on = h; o.faelligSpaeter = vtSchFaellig().length;
    vtSchMerken(VT_SCH[0], true); vtSchMerken(VT_SCH[0], true); vtSchMerken(VT_SCH[0], true); o.zweimal = st.r1.on === h + 1; delete st.r1;
    st[falsch] = { b: -9, on: 1e99 }; const wieFaellig = vtSchFaellig().length === 1; vtSchMerken(VT_SCH.find((x) => x.id === falsch), true); o.heil = wieFaellig && st[falsch].b === 1 && st[falsch].on === h + 1;
    o.klar = VT_SCH_FAELLE.every((e) => e.hoert.every(([t]) => e.wort.some(([w]) => t.toLowerCase().includes(w)) && VT_SCH_FAELLE.filter((y) => y !== e && !y.wort.some(([w]) => t.toLowerCase().includes(w))).length >= 3));
    const sich = backupData(); userStats.schalter = {}; restoreBackup(sich); o.sicherung = Object.keys(userStats.schalter).length;
    userStats.schalter = "kaputt"; openSchalter(); o.kaputt = !!document.getElementById("sch-start");
    vtSchZettel(); const s = document.getElementById("sch-suche"); const suche = (q) => { s.value = q; s.dispatchEvent(new Event("input")); return [...document.querySelectorAll("#sch-f details")].filter((d) => !d.hidden).map((d) => d.querySelector("summary").textContent); };
    o.lost = suche("lost"); o.frist = suche("Frist"); o.nichts = suche("xyz").length === 0 && /write that down/.test(document.getElementById("sch-leer").textContent); o.mehrwort = suche("lost card").length === 1 && suche("password").length === 1; suche("Vollmacht"); o.vollmacht = [...document.querySelectorAll("#sch-m button")].filter((x) => !x.hidden).some((x) => /We need a power of attorney/.test(x.textContent)); return o;
  });
  check(r.vier && r.hilfe && r.loesung && r.wieder && /Geschafft/.test(r.ende), "Runde: Thema am Schlüsselwort erkennen, Antwort zeigen, Unsicheres kommt noch einmal", JSON.stringify(r));
  check(r.gelernt === 4 && r.morgen && r.faelligHeute === 0 && r.faelligSpaeter === 1 && r.zweimal && r.heil && r.klar && r.sicherung === 4 && r.kaputt, "Lernstand, Wiederholung am nächsten Tag und Sicherung", JSON.stringify(r));
  check(r.lost.length === 1 && /Karte verloren/.test(r.lost[0]) && r.frist.length === 1 && r.nichts && r.vollmacht && r.mehrwort, "Spickzettel findet deutsche und englische Schlüsselwörter", JSON.stringify([r.lost, r.frist]));
  await page.evaluate((a) => { const v = JSON.parse(a); if (v) userStats.schalter = v; else delete userStats.schalter; save.stats(); closeModal(); vtCourse.open("uni"); }, alt); await page.waitForTimeout(400);
  await page.click("#vp [data-schalter]"); await page.waitForTimeout(300);
  check(await page.evaluate(() => !!document.getElementById("sch-runden") && !document.getElementById("modal").classList.contains("hidden")), "Schnellkurs öffnet sich auch aus dem Uni-Start");
  const g = await page.evaluate(() => {
    const b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = { fehlt: vtSchFehlend(), kaputt: [] };
    userStats.schalterG = {};
    for (const x of VT_SCH_GESPRAECHE) for (const frei of [false, true]) {
      vtSchFuehren(x, frei);
      for (const z of x.x) {
        if (z[0]) { b(/Text zeigen/).click(); b(/Auf Deutsch/).click(); const t = document.getElementById("sch-gesagt").textContent; if (!t.includes(z[0]) || !t.includes(z[1])) o.kaputt.push(x.id + " Text"); }
        const kn = [...document.querySelectorAll("#sch-lsg > button")];
        if (frei) { kn[0].click(); b(/Konnte ich/).click(); }
        else { const ok = kn.filter((y) => y.textContent === z[2]); if (kn.length !== 3 || ok.length !== 1) { o.kaputt.push(x.id + " Auswahl"); break; } kn.find((y) => y !== ok[0]).click(); ok[0].click(); b(/Weiter/).click(); }
      }
      if (!/Gespräch geführt/.test(document.getElementById("modal-title").textContent) || userStats.schalterG[x.id] !== (frei ? 2 : 1)) o.kaputt.push(x.id + " Ende " + frei);
    }
    { const x = VT_SCH_GESPRAECHE[0]; userStats.schalterG = {}; vtSchFuehren(x, true); for (const z of x.x) { document.querySelector("#sch-lsg > button").click(); b(/Noch unsicher/).click(); } o.unsicher = userStats.schalterG[x.id] === 1 && !!b(/Noch einmal frei/); for (const y of VT_SCH_GESPRAECHE) userStats.schalterG[y.id] = 2; save.stats(); }
    openSchalter(); vtSchGespraeche(); o.haken = [...document.querySelectorAll("#sch-liste button")].filter((y) => /✅/.test(y.textContent)).length;
    o.sicher = JSON.parse(backupData()).stats.schalterG.g1 === 2; o.n = VT_SCH_GESPRAECHE.length;
    let aufg = 0; for (let i = 0; i < 400; i++) { const a = vtSchHoerAufgabe(["nummer", "name", "datum", "betrag"][i % 4]); const zahl = i % 4 ? 1 : a.en.replace(/[.,]/g, "").split(" ").reduce((q, w) => q[0] ? [0, q[1] + 2] : w === "double" ? [1, q[1]] : [0, q[1] + 1], [0, 0])[1] === 6; if (!zahl || !a.en || !a.loesung || (a.wahl && (new Set(a.wahl).size !== 4 || !a.wahl.includes(a.loesung)))) o.kaputt.push("Höraufgabe " + a.en); aufg++; }
    vtSchHoeren(); b(/8 Aufgaben/).click(); let n = 0;
    while (document.getElementById("sch-ein") && n++ < 12) { const w = document.getElementById("sch-in"); if (w) { w.value = "falsch"; b(/Prüfen/).click(); } else document.querySelector("#sch-ein button").click(); b(/Weiter|Ergebnis/).click(); }
    o.hoeren = n === 8 && /Fertig/.test(document.getElementById("modal-title").textContent); delete userStats.schalterG; save.stats(); return o;
  });
  check(!g.fehlt.length && !g.kaputt.length && g.haken === g.n && g.sicher && g.unsicher, "Alle Gespräche lassen sich mit Auswahl und frei führen und enthalten jeden Leitfaden-Satz", JSON.stringify(g).slice(0, 400));
  check(g.hoeren, "Übung „Namen und Nummern“: 8 Aufgaben bis zum Ergebnis");
  const gr = await page.evaluate(() => {
    const b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = { kaputt: [] };
    const spiele = (m, fehler) => { vtSchGrammatik(m); b(/Jetzt üben/).click(); for (let i = 0; i < 4; i++) { const t = document.querySelector("#modal-body .big").textContent, u = m.ueb.find((x) => x[0] === t), k = [...document.querySelectorAll("#sch-wahl button")]; if (k.length !== 3) o.kaputt.push(m.id + " Auswahl"); if (i < fehler) { k.find((x) => x.textContent !== u[1]).click(); if (!/Noch nicht/.test(document.getElementById("sch-lsg").textContent)) o.kaputt.push(m.id + " Hilfe"); } k.find((x) => x.textContent === u[1]).click(); if (!document.getElementById("sch-lsg").textContent.includes(t.replace("___", u[1]))) o.kaputt.push(m.id + " Lösung"); b(/Weiter/).click(); } return document.querySelector("#modal-body .big").textContent; };
    userStats.schalterGr = {}; delete userStats.schalterGrTag; const h = vtSchTag();
    o.erste = vtSchGrNaechstes().id; for (const m of VT_SCH_GRAM) spiele(m, 0); o.alle = VT_SCH_GRAM.every((m) => userStats.schalterGr[m.id].b === 1 && userStats.schalterGr[m.id].on === h + 1); o.nichts = vtSchGrNaechstes() === null;
    { const sich = userStats.schalterGr; let d = h; for (const jeder of [0, 4]) { userStats.schalterGr = {}; delete userStats.schalterGrNeu; const da = new Set(); let n = 0; for (d = h; d < h + 60 && da.size < 8; d++) { window.vtSchHeuteTest = d; const m = vtSchGrNaechstes(); n++; if (!m) continue; userStats.schalterGrNeu = !da.has(m.id); da.add(m.id); userStats.schalterGr[m.id] = vtSchNeuerStand(userStats.schalterGr[m.id], !jeder || n % jeder !== 0); } o["tage" + jeder] = n; } delete window.vtSchHeuteTest; userStats.schalterGr = sich; }
    spiele(VT_SCH_GRAM[0], 0); o.zweimal = userStats.schalterGr.m1.on === h + 1; userStats.schalterGr.m1.on = h; o.wieder = vtSchGrNaechstes().id === "m1"; spiele(VT_SCH_GRAM[0], 0); o.weiter = userStats.schalterGr.m1.b === 2 && userStats.schalterGr.m1.on === h + 3;
    o.text = spiele(VT_SCH_GRAM[0], 2); o.zurueck = userStats.schalterGr.m1.b === 1; o.sicher = JSON.parse(backupData()).stats.schalterGr.m8.b === 1; userStats.schalterGr = "kaputt"; openSchalter(); o.heil = !!document.getElementById("sch-gram").children.length; delete userStats.schalterGr; delete userStats.schalterGrTag; save.stats(); return o;
  });
  check(!gr.kaputt.length && gr.erste === "m1" && gr.alle && gr.nichts && gr.tage0 <= 16 && gr.tage4 <= 16 && gr.zweimal && gr.wieder && gr.weiter && /2 von 4/.test(gr.text) && gr.zurueck && gr.sicher && gr.heil, "Grammatik in 3 Minuten: alle acht Muster, Wiederholung und Sicherung", JSON.stringify(gr).slice(0, 400));
  // Verstehen-Training: Auswahl, Nachfragen, falsche Antwort kommt wieder, schwere Sätze, Lernstand, beschädigte Daten
  const hoer = await page.evaluate(() => {
    const alt = JSON.stringify(userStats), b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {}, titel = () => document.getElementById("modal-title").textContent, S0 = vtSchSprich; let gehoert = ""; vtSchSprich = (en) => { gehoert = en; };
    try {
      openSchalter(); o.knopf = !!b(/Verstehen-Training.*0 von 96|Verstehen-Training.*von 96/); userStats.schalterHoer = {};
      const lauf = (wie) => { vtSchVerstehen(); const l = { n: 0, sos: 0, vier: true, laut: true, leichter: 0, nah: true }; while (!/Geschafft/.test(titel()) && l.n++ < 60) {
        b(/Text zeigen/).click(); const en = document.querySelector("#sch-text [lang=en]").textContent; let x = VT_SCH_HOERLISTE.find((y) => y.en === en) || (() => { const h = VT_SCH_SCHWER.find((y) => y[1] === en); return { e: VT_SCH_FAELLE.find((e) => e.id === h[0]), en, leicht: h[5] }; })();
        const kn = [...document.querySelectorAll("#sch-wahl button")]; l.vier = l.vier && kn.length === 5 && /🆘/.test(kn[4].textContent); if (kn.some((k) => VT_SCH_HOER_NAH[x.e.id].some((id) => k.textContent.includes(VT_SCH_FAELLE.find((e) => e.id === id).titel)))) l.nah = false;
        const w = wie(l.n, x); if (w === "sos") { l.sos++; b(/🆘/).click(); l.laut = l.laut && /Could you (repeat|speak)/.test(document.getElementById("modal-body").textContent); b(/Laut gesagt/).click(); b(/Text zeigen/).click(); const t = document.querySelector("#sch-text [lang=en]").textContent; if (x.leicht && t === x.leicht) l.leichter++; l.laut = l.laut && t === (x.leicht || x.en) && !b(/🆘/); }
        [...document.querySelectorAll("#sch-wahl button")].find((k) => k.textContent.includes(x.e.titel) === (w !== "falsch")).click(); l.schluessel = !!document.querySelector("#modal-body mark") && l.schluessel !== false; b(/^(Weiter|Ergebnis)/).click();
      } return l; };
      const eins = lauf((n) => (n === 1 ? "sos" : n === 2 ? "falsch" : "gut")); o.eins = eins.n === 11 && eins.vier && eins.laut && eins.nah && eins.schluessel; o.ergebnis = /0 von 10 sofort/.test(document.getElementById("modal-body").textContent) && /9 mit Nachfragen oder Text/.test(document.getElementById("modal-body").textContent);
      /* ohne Text zeigen: zählt als sofort verstanden und hebt die Stufe */
      vtSchVerstehen(); for (let i = 0; i < 10; i++) { const kn = [...document.querySelectorAll("#sch-wahl button")]; b(/Noch einmal hören/).click(); const e = VT_SCH_HOERLISTE.find((y) => y.en === gehoert); kn.find((k) => k.textContent.includes(e.e.titel)).click(); b(/^(Weiter|Ergebnis)/).click(); } o.sofort = /10 von 10 sofort/.test(document.getElementById("modal-body").textContent) && vtSchHoerKann() === 10;
      userStats.schalterHoer = {}; for (const x of VT_SCH_HOERLISTE.slice(0, 12)) userStats.schalterHoer[x.id] = 1; const z = vtSchHoerWahl(); o.schwer = z.length === 10 && z.filter((x) => x.leicht).length === 2 && new Set(z.filter((x) => x.id).map((x) => x.e.id)).size === 8 && z.filter((x) => x.id && vtSchHoerStufe(x)).length >= 1; o.antwort = VT_SCH_HOERLISTE.find((x) => /How much is the semester fee/.test(x.en)).antwort.id === "r6" && VT_SCH_HOERLISTE.every((x) => x.antwort && x.antwort.de);
      const drei = lauf((n, x) => (x.leicht ? "sos" : "gut")); o.leichter = drei.leichter === 2 && drei.laut; const sich = JSON.parse(backupData()); o.sicherung = Object.keys(sich.stats.schalterHoer).length >= 12;
      userStats.schalterHoer = { "f1.0": "x", "f1.1": -5, "f1.2": 99 }; o.heil = vtSchHoerKann() === 1; userStats.schalterHoer = "kaputt"; vtSchVerstehen(); o.kaputt = !!b(/🆘/);
    } finally { vtSchSprich = S0; userStats = JSON.parse(alt); save.stats(); closeModal(); } return o;
  });
  check(Object.values(hoer).every(Boolean), "Verstehen-Training: 96 Hörsätze, Nachfragen, schwere Sätze einfacher gesagt, Lernstand", JSON.stringify(hoer));
  check(!errors.length, "Schnellkurs ohne Skriptfehler", errors.join("; ").slice(0, 300));
  await ctx.close();
});
// Einfache Ansicht „Heute“: Start, ganzer Tag, Fenster schließen, Umschalten, Neuladen, Wörter für den Schalter zuerst
await step("Heute", async () => {
  const { ctx, page, errors } = await openApp("normal", {}, "");
  const sicht = () => page.evaluate(() => { const v = (id) => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }; return { heute: v("heute"), panel: v("ctrl-panel"), stage: v("stage"), zurueck: v("btn-zu-heute"), einfach: v("btn-einfach"), n: [...document.querySelectorAll("button")].filter((b) => b.getClientRects().length).length, schritte: vtHeuteStand().map((x) => x.titel) }; });
  // Die App startet immer in der normalen Ansicht; die einfache öffnet nur der Knopf, auch wenn ein Gerät sie sich früher gemerkt hat
  await page.evaluate(() => { for (const k of ["vt_ansicht_v1", "vt_ansicht_v2"]) localStorage.setItem(k, "einfach"); }); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500);
  let s = await sicht();
  check(s.panel && s.stage && s.einfach && !s.heute, "App startet in der normalen Ansicht, die einfache ist nur ein Knopf", JSON.stringify(s));
  await page.evaluate(() => document.getElementById("splash")?.click()); await page.waitForTimeout(700);
  await page.click("#btn-einfach"); await page.waitForTimeout(400); s = await sicht();
  check(s.heute && !s.panel && !s.stage && s.n <= 5 && s.schritte.length === 2, "Einfache Ansicht: eine Aufgabe, ein Knopf, drei Bereiche und der Weg zurück", JSON.stringify(s));
  await page.click("#heute-los button"); await page.waitForTimeout(300);
  check(/Schritt 1/.test(await page.evaluate(() => document.getElementById("modal-title").textContent)), "„Los geht’s“ startet den ersten Schritt");
  await page.click("#modal-close"); await page.waitForTimeout(300); s = await sicht();
  check(s.heute && !s.stage, "Fenster schließen führt zurück zu „Heute“", JSON.stringify(s));
  const tag = await page.evaluate(() => {
    const b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {};
    vtSchUeben(VT_SCH_RUNDEN[0].x, "Schritt 1"); let r1 = 0; while (b(/Antwort zeigen/) && r1++ < 30) { b(/Antwort zeigen/).click(); b(/Konnte ich/).click(); } o.zweimal = r1 === 12;
    o.knopf = /^Weiter: 5 neue Wörter$/.test((b(/^Weiter/) || {}).textContent); b(/^Weiter/).click(); o.kette = /Neue Wörter/.test(document.getElementById("modal-title").textContent); vtHeute(); o.st = vtHeuteStand().map((x) => x.icon + x.fertig); o.naechstes = vtSchNaechstes().text;
    userStats.schalter.r1.on = vtSchTag(); vtHeute(); o.wdh = vtHeuteStand().map((x) => x.icon + x.fertig); vtHeuteStand()[0].los(); b(/Antwort zeigen/).click(); b(/Konnte ich/).click(); b(/^Weiter/).click(); vtHeute(); o.wdhFertig = vtHeuteStand().map((x) => x.icon + x.fertig);
    const w = vtNewOrder().map((p) => p.en); o.woerter = w.indexOf("card") >= 0 && w.indexOf("card") < 20 && w.indexOf("nickname") > 60; o.gleich = new Set(vtNewOrder()).size === w.length; return o;
  });
  check(tag.zweimal && tag.knopf && tag.st.join() === "⚡true,🌱false" && tag.kette && /Schritt 2/.test(tag.naechstes) && tag.wdh.join() === "🔁false,⚡true,🌱false" && tag.wdhFertig[0] === "🔁true", "Tag läuft Schritt für Schritt weiter", JSON.stringify(tag));
  check(tag.woerter && tag.gleich, "Neue Wörter beginnen mit Grundwörtern und Wörtern für den Schalter", JSON.stringify(tag));
  await page.evaluate(() => { startSession("unlearned_only", vtNewCandidates(2), "new"); }); await page.waitForTimeout(400); s = await sicht();
  check(s.stage && s.zurueck && !s.heute && !s.panel, "Übung zeigt nur die Aufgabe und „✕“", JSON.stringify(s));
  await page.click("#btn-zu-heute"); await page.waitForTimeout(300); s = await sicht();
  const nachRunde = s.heute; await page.evaluate(() => { openSchalter(); document.querySelector("#sch-alle button").click(); }); await page.waitForTimeout(400); s = await sicht();
  const ausWeg = nachRunde && s.panel && s.stage && s.einfach && !s.heute;
  await page.evaluate(() => { document.getElementById("btn-einfach").click(); [...document.querySelectorAll("#heute-mehr button")].find((b) => /Normale Ansicht/.test(b.textContent)).click(); }); await page.waitForTimeout(400); s = await sicht();
  check(ausWeg && s.panel && s.stage && !s.heute, "„← Normale Ansicht“ führt aus „Heute“ und „Mein Weg“ zurück", JSON.stringify(s));
  await page.evaluate(() => document.getElementById("btn-einfach").click()); await page.waitForTimeout(300); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500); s = await sicht();
  const normal = s.panel && !s.heute; await page.evaluate(() => { document.getElementById("splash")?.remove(); document.getElementById("btn-einfach").click(); }); await page.waitForTimeout(400); s = await sicht(); const heute = s.heute;
  await page.evaluate(() => history.back()); await page.waitForTimeout(500); s = await sicht(); const taste = s.panel && !s.heute && await page.evaluate(() => typeof vtHeute === "function");
  await page.evaluate(() => document.getElementById("btn-einfach").click()); await page.waitForTimeout(400); s = await sicht();
  check(normal && heute && taste && s.heute && !s.panel, "Nach dem Neuladen wieder normal; Zurück-Taste führt aus „Heute“ zur normalen Ansicht", JSON.stringify({ normal, heute, taste, ...s }));
  const fokus = await page.evaluate(() => {
    const v = (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, n = (q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length).length, aktiv = () => [...document.querySelectorAll("#app-nav button")].filter((x) => x.getClientRects().length && x.getAttribute("aria-current") === "page").map((x) => x.textContent).join(), o = {}, alt = JSON.stringify(userStats);
    vtHeute(); o.leiste = n("#app-nav button") === 3 && aktiv() === "☀️Heute"; document.querySelector("#app-nav [data-schalter]").click(); o.weg = aktiv() === "🗺️Mein Weg" && v("#app-nav") && !v("#modal-close") && n("#sch-runden button") === 5;
    document.querySelector("#app-nav [data-zettel]").click(); o.zettel = aktiv() === "📋Spickzettel" && v("#sch-suche"); document.querySelector('#app-nav [data-nav="practice"]').click(); o.zurueck = aktiv() === "☀️Heute" && v("#heute") && !v("#modal");
    vtSchRunde(0); o.lernen = !v("#app-nav") && v("#modal-balken") && v("#modal-close") && n("#sch-nav button") === 1 && !!document.getElementById("modal").classList.contains("voll"); document.getElementById("modal-close").click(); o.zu = v("#app-nav") && v("#heute");
    const st = vtHeuteStand; vtHeuteStand = () => st().map((x) => ({ ...x, fertig: true })); vtHeute(); o.fertig = /Für heute geschafft/.test(document.getElementById("heute").textContent) && /App jetzt schließen/.test(document.getElementById("heute").textContent) && n("#heute button") === 1; vtHeuteStand = st;
    userStats = JSON.parse(alt); vtHeute(); return o;
  });
  check(Object.values(fokus).every(Boolean), "Fokus: drei Bereiche unten, beim Lernen nur die Aufgabe, danach „Für heute geschafft“", JSON.stringify(fokus));
  // Hinweisleiste verdeckt den Knopf nicht, ehrliche Vorschau, Einzahl, Zurück-Taste
  const drum = await page.evaluate(async () => {
    const o = {}, w = (ms) => new Promise((r) => setTimeout(r, ms)), alt = JSON.stringify(userStats), v = (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; };
    vtHeute(); vtBar("vt-upd-done", "✓ <b>App aktualisiert</b> · Version 99, Stand 01.01.2027: " + "Neues in dieser Version. ".repeat(6), [["OK", null, true], ["Neuigkeiten", null]]); await w(100);
    const k = document.querySelector("#heute-los button").getBoundingClientRect(), l = document.getElementById("vt-upd-done").getBoundingClientRect(); o.hoehe = Math.round(l.height); const da = document.elementsFromPoint(k.left + k.width / 2, k.top + k.height / 2).filter((e) => !e.closest("#splash"))[0]; /* Der Startbildschirm liegt nach dem Neuladen noch darüber */ o.oben = da ? da.tagName + (da.closest("[id]") || {}).id : "nichts"; o.leiste = l.height < 240 && document.querySelector("#heute-los button").contains(da);
    vtSchRunde(0); o.leisteWeg = !v("#vt-upd-done"); closeModal(); document.getElementById("vt-upd-done").remove();
    const d = () => document.getElementById("heute-danach").textContent; vtHeute(); o.danach = /Lückensätze/.test(d());
    userStats.schalterTag = dayStamp(); vtHeute(); o.nurWoerter = /neue Wörter/.test(document.querySelector("#heute h1").textContent) && /Danach heute: .*Lückensätze/.test(d());
    const srs = srsMap; srsMap = { [makePairId(ALL[0])]: { level: 1, nextDue: Date.now() - 1000, errors: 0 } }; vtHeute(); o.einzahl = document.querySelector("#heute h1").textContent === "1 fälliges Wort" && /Dieses Wort/.test(document.getElementById("heute").textContent) && /neue Wörter, 1 neuer Satz, Lückensätze/.test(d()); srsMap = srs;
    userStats = JSON.parse(alt); userStats.schalter = {}; for (const r of VT_SCH_RUNDEN.slice(0, 3)) for (const e of r.x) userStats.schalter[e.id] = { b: 2, on: vtSchTag() + 2 }; delete userStats.schalterTag; delete userStats.schalterVor; vtHeute(); o.woche = !vtWocheDran() && (/Wochen-Check/.test(d()) || Boolean(vtWocheLetzter()));
    userStats = JSON.parse(alt); vtHeute(); vtHeuteStart(vtHeuteNaechster()); const offen = v("#modal"); history.back(); await w(300); o.zurueck = offen && !v("#modal") && v("#heute") && v("#app-nav");
    startSession("unlearned_only", vtNewCandidates(2), "new"); vtZurueckMerken(); openModal("Test", "x"); history.back(); await w(300); const nochDa = !v("#modal") && v("#stage") && !v("#heute"); history.back(); await w(300); o.zurueckZweimal = nochDa && v("#heute");
    vtTagschritt(); vtCourse.trainCards(); openModal("Test", "x"); history.back(); await w(300); const karte = !v("#modal") && v("#vp"); history.back(); await w(300); o.zurueckKarten = karte && v("#heute") && !document.body.classList.contains("tagschritt"); return o;
  });
  check(Object.values(drum).every(Boolean), "Hinweis verdeckt „Los geht’s“ nicht, Vorschau und Einzahl stimmen, Zurück-Taste beendet die Aufgabe", JSON.stringify(drum));
  await page.evaluate(() => vtCourse.open("course")); await page.waitForTimeout(500); const kurs = await page.evaluate(() => document.getElementById("vp") && document.getElementById("vp").getClientRects().length > 0);
  await page.evaluate(() => document.querySelector('#app-nav [data-nav="practice"]').click()); await page.waitForTimeout(400); s = await sicht();
  check(kurs && s.heute, "Lernpfad öffnet sich, „Üben“ führt zurück zu „Heute“", JSON.stringify(s));
  const wege = await page.evaluate(async () => {
    const v = (id) => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }, w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
    for (const [bereich, knopf] of [["library", /Große Bibliothek/], ["profile", /Texte importieren/], ["practice", /Lern-Studio/]]) {
      vtCourse.open(bereich); await w(300); const b = [...document.querySelectorAll("#vp button")].find((x) => knopf.test(x.textContent)); if (!b) { o[bereich] = "Knopf fehlt"; continue; }
      b.click(); await w(400); const da = v("studio") && v("page"); vtHeute(); await w(100); o[bereich] = da && v("heute") && !v("studio");
    }
    const alt = srsMap; srsMap = {}; for (const p of ALL.slice(0, 40)) srsMap[makePairId(p)] = { level: 2, nextDue: Date.now() + 9e8, errors: 0 }; userStats.lastBackup = 0; vtHeute(); o.sichern = /Lernstand sichern/.test(document.getElementById("heute-mehr").textContent); srsMap = alt;
    applyBeginnerMode(!userStats.beginnerMode); await w(200); o.modus = v("heute"); applyBeginnerMode(!userStats.beginnerMode); await w(200); return o;
  });
  check(Object.values(wege).every((x) => x === true), "Lesetexte, Lern-Studio und Text-Import öffnen sich auch aus der einfachen Ansicht; Sicherung wird angeboten", JSON.stringify(wege));
  // Etappe 5: alles Fällige an einem Ort · Etappe 6: Sprechen prüfen · Etappe 7: Wochen-Check
  const sammel = await page.evaluate(() => {
    const alt = JSON.stringify(userStats), vc = window.vtCourse, d = vc.dueCards, u = vc.uniDue, o = { ruf: [] }, tc = vc.trainCards, ur = vc.uniRepeat;
    userStats.schalter = {}; for (const e of VT_SCH_RUNDEN[0].x) userStats.schalter[e.id] = { b: 1, on: vtSchTag() + 1 }; userStats.schalter.r1.on = vtSchTag(); delete userStats.pfadTag;
    vc.dueCards = () => 4; vc.uniDue = () => 2; vc.trainCards = () => o.ruf.push("pfad"); vc.uniRepeat = () => o.ruf.push("uni");
    const w = () => vtHeuteStand().find((x) => x.icon === "🔁"); o.text = w().text; userStats.schalter.r1.on++; w().los(); vc.uniDue = () => 0; w().los(); vtPfadFertig(3); o.fertig = w().fertig;
    vc.dueCards = d; vc.uniDue = u; vc.trainCards = tc; vc.uniRepeat = ur; o.nav = document.querySelector('#app-nav [data-nav="practice"]').textContent; userStats = JSON.parse(alt); save.stats(); vtHeute(); return o;
  });
  check(sammel.text === "1 vom Schalter · 2 aus dem Uni-Start · 4 aus dem Lernpfad" && sammel.ruf.join() === "uni,pfad" && sammel.fertig && /Heute/.test(sammel.nav), "„Wiederholen“ sammelt Schalter, Uni-Start und Lernpfad", JSON.stringify(sammel));
  const hirn = await page.evaluate(async () => {
    const alt = JSON.stringify(userStats), b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {}, h = vtSchTag(), abend = () => vtHeuteStand().find((x) => x.icon === "🌙"), w = (ms) => new Promise((r) => setTimeout(r, ms));
    userStats.schalter = {}; delete userStats.schalterNeu; delete userStats.abendTag; delete userStats.schalterOft; delete userStats.blitz;
    window.vtStundeTest = 18; o.ohne = !abend(); for (const e of VT_SCH_RUNDEN[0].x) vtSchMerken(e, true); o.zuFrueh = !abend(); userStats.schalterNeu.um -= 46 * 60000; window.vtStundeTest = 16; o.vor17 = !abend(); window.vtStundeTest = 18; o.da = !!abend() && !abend().fertig && /6 Sätze/.test(abend().text);
    abend().los(); let n = 0; while (b(/Antwort zeigen/) && n++ < 20) { b(/Antwort zeigen/).click(); b(/Konnte ich/).click(); } o.einmal = n === 6; o.fertig = abend().fertig; { const um = userStats.schalterNeu.um; vtSchNeuVormerken("r1"); o.um = userStats.schalterNeu.um === um && abend().fertig; vtSchNeuVormerken("f9"); o.neuerAbend = userStats.abendTag !== dayStamp(); userStats.schalterNeu.ids.pop(); } o.abstand = userStats.schalter.r1.b === 1 && userStats.schalter.r1.on === h + 1;
    window.vtStundeTest = 7; userStats.schalter.r1.on = h; o.morgen = /Vor dem Dienst/.test(vtHeuteStand().find((x) => x.icon === "🔁").titel); userStats.schalter.r1.on = h + 1; delete window.vtStundeTest;
    vtSchRunde(1); b(/^Weiter/).click(); o.plan = /Wenn ich „lost“ höre, dann sage ich: I can print a new card/.test(document.getElementById("modal-body").textContent); vtSchRunde(0); o.plan2 = /Wenn jemand an den Schalter kommt, dann sage ich/.test(document.getElementById("modal-body").textContent);
    for (const e of VT_SCH_RUNDEN[1].x) userStats.schalter[e.id] = { b: 2, on: h + 2 }; vtSchBlitz(); o.zeit = !!document.querySelector(".sch-zeit"); for (let i = 0; i < 8; i++) { b(/Gesagt/).click(); b(i ? /✅ Ja/ : /🔁 Nein/).click(); } o.blitz = userStats.blitz === 7 && /7 von 8|geschafft/.test(document.getElementById("modal-title").textContent + document.getElementById("modal-body").textContent) && userStats.schalterTag === dayStamp();
    { const s = VT_SCH_BLITZ_SEK.slice(); VT_SCH_BLITZ_SEK[0] = VT_SCH_BLITZ_SEK[1] = 0.05; vtSchBlitz(); for (let i = 0; i < 8; i++) { await w(120); b(/✅ Ja/).click(); } o.zuSpaet = /0 von 8/.test(document.getElementById("modal-body").textContent); VT_SCH_BLITZ_SEK[0] = s[0]; VT_SCH_BLITZ_SEK[1] = s[1]; }
    vtSchBlitz(); closeModal(); await w(100); o.zu = document.getElementById("modal").classList.contains("hidden");
    vtSchRueckblick(); const f = [...document.querySelectorAll("#sch-liste button")], k = (t) => f.find((x) => t.test(x.textContent)); k(/Zahlung/).click(); k(/Zahlung/).click(); k(/Weg/).click(); b(/Speichern/).click(); o.schwer = !userStats.schalter.f5 && !userStats.schalter.f12 && userStats.schalterOft.f12 === 1 && /Schritt 3/.test(vtSchNaechstes().text) && !vtWocheBereit(); openSchalter(); o.gleich = /Schritt 3/.test(document.querySelector("#sch-runden .jetzt").textContent); { const sch = userStats.schalter; userStats.schalter = {}; o.erst1 = vtSchOffeneRunde() === 0; userStats.schalter = sch; }
    vtSchRueckblick(); { const g = [...document.querySelectorAll("#sch-liste button")], z = g.find((x) => /Karte verloren/.test(x.textContent)); z.click(); z.click(); g.find((x) => /Weg/.test(x.textContent)).click(); b(/Speichern/).click(); } o.gelernt = userStats.schalter.f1.b === 1 && userStats.schalter.f1.on === h + 1 && userStats.schalterOft.f12 === 1 && userStats.schalterOft.f1 === 1;
    userStats.schalterOft.f12 = 5; vtSchZettel(); o.oben = /Weg/.test(document.querySelector("#sch-f details summary").textContent); userStats.schalterOft = userStats.schalterNeu = userStats.blitz = "kaputt"; vtSchZettel(); vtHeute(); openSchalter(); o.heil = !!document.getElementById("sch-runden");
    const S0 = speechSynthesis.getVoices; speechSynthesis.getVoices = () => [{ lang: "en-GB", name: "a" }, { lang: "en-US", name: "b" }, { lang: "de-DE", name: "c" }]; const ak = new Set(Array.from({ length: 60 }, vtSchAkzent)); speechSynthesis.getVoices = () => [{ lang: "en-GB", name: "a" }]; o.stimmen = ak.has("en-GB") && ak.has("en-US") && ak.size === 2 && vtSchAkzent() === null; speechSynthesis.getVoices = S0;
    userStats = JSON.parse(alt); save.stats(); vtHeute(); return o;
  });
  check(Object.values(hirn).every(Boolean), "Lernmethoden: Abendrunde, Morgen-Start, Wenn-dann-Plan, Blitzrunde, Rückblick, wechselnde Stimmen", JSON.stringify(hirn));
  // mit echten Karten: Uni-Start-Satz falsch beantwortet, Lernpfad nur mit Fälligem
  const echt = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, vc = window.vtCourse, vp = () => document.getElementById("vp"), kn = (t) => [...vp().querySelectorAll("button")].find((x) => t.test(x.textContent));
    // immer zuerst eine falsche Antwort, damit der Satz am selben Tag fällig bleibt
    const zeilen = window.vtCourseCheck().uni.flatMap((u) => u.lines), falschZuerst = (l) => { const f = document.querySelector("#vp .ud-prompt").textContent, z = zeilen.find((x) => x[0] === f || x[1] === f); return l.slice().sort((a, b) => (z && z.includes(a.textContent)) - (z && z.includes(b.textContent))); };
    vc.open("uni"); await w(200); vp().querySelector('[data-unit="0"]').click(); await w(150);
    for (let i = 0; i < 40 && !/Gespräch geübt/.test(vp().textContent); i++) {
      const wahl = [...vp().querySelectorAll("#ud-options button")];
      if (wahl.length) { for (const x of falschZuerst(wahl)) { if (!x.isConnected || !vp().querySelector("#ud-options button")) break; x.click(); await w(30); } }
      const b = kn(/Weiter zu Satz|Jetzt ausprobieren|Antwort vergleichen|Laut geübt|^Weiter$/); const alle = [...vp().querySelectorAll("button")].filter((x) => /Laut geübt/.test(x.textContent)); (alle[0] || b)?.click(); await w(60);
    }
    o.vorher = vc.uniDue(); vtHeute(); const s = () => vtHeuteStand().find((x) => x.icon === "🔁"); o.text = s() ? s().text : "";
    if (o.vorher) { s().los(); await w(200); for (let i = 0; i < 40 && !/Wiederholung beendet/.test(vp().textContent); i++) { const wahl = [...vp().querySelectorAll("#ud-options button")]; for (const x of wahl.length ? falschZuerst(wahl) : []) { if (!vp().querySelector("#ud-options button")) break; x.click(); await w(30); } kn(/^Weiter$/)?.click(); await w(60); } o.nur = !document.getElementById("app-nav").getClientRects().length && !vp().querySelector("nav").getClientRects().length && document.getElementById("btn-zu-heute").getClientRects().length > 0 && !kn(/Übersicht/); o.knopf = !!kn(/^(Weiter: |Fertig für heute)/); vtHeute(); await w(100); }
    o.nachher = s() ? s().text : "weg"; o.heute = document.getElementById("heute").getClientRects().length > 0;
    vc.trainCards(true); await w(200); o.leer = /Keine Karten bereit/.test(vp().textContent); vc.trainCards(); await w(200); o.voll = /1\/\d+/.test(vp().textContent); vtHeute(); return o;
  });
  check(echt.vorher === 3 && /Uni-Start/.test(echt.text) && echt.knopf && echt.nur && !/Uni-Start/.test(echt.nachher) && echt.heute, "Uni-Start wiederholen bleibt nicht hängen und führt zurück zu „Heute“", JSON.stringify(echt));
  check(echt.leer && echt.voll, "Lernpfad-Wiederholung aus „Heute“ zeigt nur fällige Karten", JSON.stringify(echt));
  const mic = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {}, alt = userStats.sprechen, R = [window.SpeechRecognition, window.webkitSpeechRecognition]; let sagt = "", start = 0;
    window.SpeechRecognition = class { start() { start++; setTimeout(() => { if (sagt) this.onresult({ results: [[{ transcript: "quatsch" }, { transcript: sagt }]] }); else this.onerror({ error: "not-allowed" }); this.onend && this.onend(); }, 20); } abort() {} };
    delete userStats.sprechen; vtSchRunde(0); b(/Sprechen prüfen/).click(); o.frage = /Google oder Apple/.test(document.getElementById("modal-body").textContent) && start === 0;
    sagt = "hello how can i help you"; b(/Einschalten/).click(); await w(80); o.alles = /Alles angekommen/.test(document.getElementById("modal-body").textContent);
    sagt = "hello how can you"; b(/Sprechen prüfen/).click(); await w(80); o.gelb = [...document.querySelectorAll(".sch-mikro mark")].map((x) => x.textContent).join(" ");
    sagt = ""; b(/Sprechen prüfen/).click(); await w(80); o.gesperrt = /nicht freigegeben/.test(document.getElementById("modal-body").textContent);
    o.kurz = vtSchVergleich("I'll ask my colleague.", "I will ask my colleague").anteil === 1 && vtSchVergleich("My card isn't working.", "my card is not working").anteil === 1 && vtSchVergleich("One moment, please.", "").anteil === 0 && vtSchVergleich("A replacement card costs thirty euros.", "a replacement card costs €30").anteil === 1 && vtSchVergleich("The deadline is the thirteenth of November.", "the deadline is the 13th of november").anteil === 1 && vtSchVergleich("twenty-one", "21").anteil === 1;
    sagt = "we can give out information about other people"; vtSchFuehren(VT_SCH_GESPRAECHE[5], true); b(/Lösung/).click(); b(/Sprechen prüfen/).click(); await w(80); o.nicht = !/✅/.test(document.querySelector(".sch-mikro").textContent);
    { let ab = 0; const K = window.SpeechRecognition; window.SpeechRecognition = class { start() {} abort() { ab++; this.onerror && this.onerror({ error: "aborted" }); } }; b(/Sprechen prüfen/).click(); const hoert = /Ich höre zu/.test(document.querySelector(".sch-mikro").textContent); vtSchSprich("Hello."); await w(50); o.stopp = hoert && ab >= 1; window.SpeechRecognition = K; }
    userStats.sprechen = false; vtSchRunde(0); o.aus = !b(/Sprechen prüfen/); openSchalter(); o.uebersicht = !!b(/Sprechen prüfen: aus/); [window.SpeechRecognition, window.webkitSpeechRecognition] = R; if (alt === undefined) delete userStats.sprechen; else userStats.sprechen = alt; save.stats(); closeModal(); return o;
  });
  check(mic.frage && mic.alles && mic.gelb === "I help", "Sprechen prüfen fragt zuerst und zeigt nicht erkannte Wörter", JSON.stringify(mic));
  check(mic.gesperrt && mic.kurz && mic.nicht && mic.stopp && mic.aus && mic.uebersicht, "Sprechen prüfen: gesperrtes Mikrofon, Kurzformen, Ausschalten", JSON.stringify(mic));
  const woche = await page.evaluate(() => {
    const alt = JSON.stringify(userStats), b = (t) => [...document.querySelectorAll("#modal-body button")].find((x) => t.test(x.textContent)), o = {}, h = vtSchTag();
    userStats.schalter = {}; userStats.schalterGr = {}; delete userStats.wochenCheck; o.vorher = vtWocheDran();
    for (const r of VT_SCH_RUNDEN) for (const e of r.x) userStats.schalter[e.id] = { b: 4, on: h + 9 }; delete userStats.schalterRunde; o.gram = vtHeuteStand().some((x) => x.icon === "🧩"); userStats.schalterRunde = dayStamp(); o.gram = o.gram && !vtHeuteStand().some((x) => x.icon === "🧩"); delete userStats.schalterRunde; userStats.schalterGr.m1 = { b: 3, on: h + 5 }; o.dran = vtWocheDran() && vtHeuteStand().some((x) => x.icon === "📈");
    let gut = true; for (let i = 0; i < 60; i++) { const f = vtWocheFragen(); if (f.length !== 10 || new Set(f.filter((q) => q.e).map((q) => q.e.id)).size !== f.filter((q) => q.e).length || f.some((q) => q.wahl.length !== 2 || new Set([q.richtig, ...q.wahl]).size !== 3)) gut = false; } o.gut = gut;
    const lauf = (z) => { vtWocheLauf(z); let n = 0; while (document.getElementById("sch-wahl") && n++ < 12) { const k = [...document.querySelectorAll("#sch-wahl button")]; k[0].click(); b(/Weiter|Ergebnis/).click(); } return document.getElementById("modal-title").textContent; };
    o.titel = lauf(true); o.eintrag = userStats.wochenCheck.length === 1 && userStats.wochenCheck[0].t === h; const p = userStats.wochenCheck[0].p; o.schwach = p === 10 || Object.values(userStats.schalter).some((x) => x.on === h + 1) || userStats.schalterGr.m1.on === h + 1 || p === 9;
    o.nichtMehr = !vtWocheDran() && vtHeuteStand().find((x) => x.icon === "📈").fertig; lauf(false); o.zaehltNicht = userStats.wochenCheck.length === 1;
    userStats.wochenCheck[0].t = h - 7; o.wieder = vtWocheDran(); lauf(true); o.balken = document.querySelectorAll(".sch-balken").length === 2; userStats.wochenCheck = "kaputt"; o.heil = vtWocheListe().length === 0 && vtWocheDran();
    userStats = JSON.parse(alt); save.stats(); vtHeute(); return o;
  });
  check(!woche.vorher && woche.gram && woche.dran && woche.gut && /Ergebnis/.test(woche.titel) && woche.eintrag && woche.schwach && woche.nichtMehr && woche.zaehltNicht && woche.wieder && woche.balken && woche.heil, "Wochen-Check: 10 Fragen, einmal in sieben Tagen gewertet, Schwaches kommt wieder", JSON.stringify(woche));
  // Paare: angetippt blau, falsch rot, richtig grün, gelöst blass – dunkel und hell
  const paare = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, alt = JSON.stringify(userStats), modus = S.mode, thema = document.documentElement.dataset.theme;
    const farbe = (e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return Math.max(r, g, b) - Math.min(r, g, b) < 25 ? "neutral" : r > g && r > b ? "rot" : g > r && g > b ? "grün" : "blau"; };
    const karten = (id) => [...document.querySelectorAll(id + " .duo-card:not(.state-matched)")];
    const sprich = speech.speak; let gesagt = ""; speech.speak = (x) => { gesagt = x; }; const hoert = (b) => getComputedStyle(b.querySelector(".pw-text")).display === "none", voll = () => document.body.classList.contains("paare-voll");
    document.querySelector('.mode-pill[data-mode="match"]').click(); await w(100); { const b = karten("#col-r")[0]; o.voll = voll() && !document.getElementById("app-nav").getClientRects().length && hoert(b) && b.getBoundingClientRect().left < karten("#col-l")[0].getBoundingClientRect().left; b.click(); o.ton = gesagt === b.textContent; document.querySelector(".pw-nicht").click(); gesagt = ""; b.click(); o.still = !hoert(b) && gesagt === b.textContent && userStats.matchText === true;
      const seite = () => karten("#col-r")[0].getBoundingClientRect().left < karten("#col-l")[0].getBoundingClientRect().left, t = [...document.querySelectorAll("#match-voice button")]; o.tausch = t.length === 3 && t.every((x) => x.getClientRects().length > 0) && seite(); const g = () => JSON.parse(SafeStorage.getItem(STORAGE_KEYS.stats)); o.gemerkt = g().matchText === true; t[0].click(); o.gemerkt = o.gemerkt && g().matchTausch === true; o.tausch = o.tausch && !seite(); startSession(RUBRICS[0].id); o.tausch = o.tausch && !seite() && !hoert(karten("#col-r")[0]); document.querySelector("#match-voice button").click(); o.tausch = o.tausch && seite();
      document.querySelectorAll("#match-voice button")[2].click(); gesagt = ""; karten("#col-r")[0].click(); o.enAus = gesagt === "" && userStats.matchEn === false; document.querySelector(".pw-nicht").click(); o.wieder = hoert(karten("#col-r")[0]) && userStats.matchEn === true; startSession(RUBRICS[0].id); }
    o.runden = S.waves.every((x) => x.length === 5);
    for (const x of S.waves[0]) for (const [id, k] of [["#col-r", "en"], ["#col-l", "de"]]) { const b = karten(id).find((y) => y.textContent === x[k]); if (!b.classList.contains("state-selected")) b.click(); }
    o.ende = !!document.querySelector("#stage .pw-ende"); await w(900); document.querySelector(".pw-weiter").click(); { const k = [...document.querySelectorAll(".pw-alt .match-grid > div")].map((x) => x.getBoundingClientRect().left); o.wechsel = k.length === 2 && k[1] < k[0] && !document.querySelector(".pw-alt [id]"); } o.weiter = S.wave === 1 && !document.querySelector("#stage .pw-ende"); document.querySelector(".pw-kopf button").click(); await w(360); o.wechsel = o.wechsel && !document.querySelector(".pw-alt, .pw-rein") && [...document.querySelectorAll(".match-grid .duo-card")].every((x) => getComputedStyle(x).opacity === "1" && getComputedStyle(x).animationName === "none"); o.zu = !voll() && document.getElementById("app-nav").getClientRects().length > 0;
    // stumm: Text statt Tonspur und kein ungewolltes Einschalten; Melden und X nach gelöster Runde
    const loesen = () => { for (const x of S.waves[S.wave]) for (const [id, k] of [["#col-r", "en"], ["#col-l", "de"]]) { const b = karten(id).find((y) => y.textContent === x[k]); if (!b.classList.contains("state-selected")) b.click(); } };
    document.querySelector('.mode-pill[data-mode="match"]').click(); setMuted(true); { const b = document.querySelectorAll("#match-voice button")[2], aus = b.getAttribute("aria-pressed"); o.stumm = !hoert(karten("#col-r")[0]) && aus === "false"; b.click(); o.stumm = o.stumm && !window.vtMuted && b.getAttribute("aria-pressed") === "true" && !hoert(karten("#col-r")[0]); document.querySelector(".pw-nicht").click(); } o.stumm = o.stumm && hoert(karten("#col-r")[0]);
    loesen(); { const xp = S.xp; document.querySelector(".pw-lob button").click(); await w(100); o.melden = !document.getElementById("modal").classList.contains("hidden") && +getComputedStyle(document.querySelector("#stage .pw-ende")).zIndex < +getComputedStyle(document.getElementById("modal")).zIndex; dismissModal(); o.melden = o.melden && S.xp === xp && !karten("#col-l").length && !!document.querySelector("#stage .pw-ende"); }
    document.querySelector(".pw-kopf button").click(); await w(150); o.xEnde = !voll() && !document.querySelector("#stage .pw-ende")?.getClientRects().length && (vtEinfach() || S.wave === 1);
    document.querySelector('.mode-pill[data-mode="match"]').click(); await w(50); history.back(); await w(200); o.zurueck = !voll();
    // anderer Bereich, während „Paare“ den Bildschirm füllt: Er muss zu sehen sein (sonst leere Seite) · Escape beendet
    document.querySelector('.mode-pill[data-mode="match"]').click(); await w(50); vtCourse.open("course"); await w(200); o.bereich = !voll() && [...document.querySelectorAll("#vp button")].filter((x) => x.getClientRects().length).length > 2; document.querySelector('#app-nav [data-nav="practice"]').click(); await w(150);
    document.querySelector('.mode-pill[data-mode="match"]').click(); await w(50); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await w(200); o.escape = !voll();
    for (const t of ["dark", "light"]) {
      document.documentElement.dataset.theme = t; S.mode = "match"; startSession(RUBRICS[0].id); await w(150);
      const l = karten("#col-l")[0], q = S.waves[S.wave].find((x) => x.de === l.textContent), r = karten("#col-r"), gut = r.find((x) => x.textContent === q.en), schlecht = r.find((x) => x !== gut), f = [farbe(l)], offen = getComputedStyle(l).color;
      l.click(); await w(250); f.push(farbe(l)); schlecht.click(); await w(250); f.push(farbe(l) + farbe(schlecht)); await w(900);
      l.click(); gut.click(); await w(250); f.push(farbe(l) + farbe(gut)); await w(900); f.push(l.matches(".state-matched") && gut.matches(".state-matched") && farbe(l) === "neutral" && getComputedStyle(l).color !== offen ? "blass" : "nein"); o[t] = f.join(" ");
    }
    if (thema) document.documentElement.dataset.theme = thema; else delete document.documentElement.dataset.theme;
    speech.speak = sprich; userStats = JSON.parse(alt); save.stats(); S.mode = modus; startSession(RUBRICS[0].id); vtHeute(); return o;
  });
  check(["voll", "ton", "still", "tausch", "gemerkt", "enAus", "wieder", "runden", "ende", "weiter", "wechsel", "zu", "stumm", "melden", "xEnde", "zurueck", "bereich", "escape"].every((k) => paare[k]), "Paare: ganzer Bildschirm, Hörkarten, Text mit Ton, Seiten tauschen, Weiter und Beenden", JSON.stringify(paare));
  // Fehler-Runde: Falsch getippte Paare kommen nach der letzten Runde von allein noch einmal, genau einmal und ohne doppelt zu zählen
  const fehlerRunde = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, alt = JSON.stringify(userStats), srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, sprich = speech.speak; speech.speak = () => {};
    const karte = (p, s) => [...document.querySelectorAll((s === "de" ? "#col-l" : "#col-r") + " .duo-card:not(.state-matched)")].find((b) => (b.querySelector(".pw-text") || b).textContent === paareText(p, s)), tippe = (a, b) => { karte(a, "de").click(); karte(b, "en").click(); };
    const balken = [], weiter = async () => { balken.push(parseInt(document.getElementById("pw-fill").style.width)); document.querySelector(".pw-weiter").dispatchEvent(new MouseEvent("click")); await w(20); };
    const runde = async (fehler) => { const r = S.waves[S.wave]; for (let i = 0; i < fehler && i < r.length; i++) { tippe(r[i], r[(i + 1) % r.length]); await w(480); } for (const p of r) tippe(p, p); await weiter(); };
    const start = (n, liste) => { userStats.size = n; userStats.matchText = true; S.mode = "match"; balken.length = 0; if (liste) startSession(RUBRICS[0].id, liste); else startSession("a1_wichtig"); }, ende = () => !document.querySelector("#stage .match-grid") && /geschafft/i.test(document.getElementById("stage").textContent);
    start(10); while (S.wave < 2 && !ende()) await runde(0); o.ohne = ende() && S.waves.length === 2;
    start(10); o.null = document.getElementById("pw-fill").style.width === "0%"; await runde(0); { const l = S.waves[1], b = () => parseInt(document.getElementById("pw-fill").style.width), v = b(); tippe(l[0], l[1]); await w(480); o.spaeterFehler = b() >= v && v > 0 && paareFehlerRunden()[0].some((p) => makePairId(p) === makePairId(l[1])); for (const p of l) tippe(p, p); document.querySelector(".pw-kopf button").click(); await w(200); o.beendet = vtEinfach() || (ende() && S.waves.length === 2); }
    start(10); const falsch = S.waves[0].slice(0, 2).map(makePairId); await runde(2); o.angekuendigt = document.getElementById("pw-runde").textContent === "2/3"; await runde(0);
    const r = S.waves[S.wave]; o.kommt = S.waves.length === 3 && r.fehler === true && r.length === 5 && new Set(r.map(makePairId)).size === 5 && falsch.every((x) => r.some((p) => makePairId(p) === x)) && document.querySelector(".pw-titel").textContent === "Deine Fehler";
    const vor = [S.ok, S.tries, userStats.dailyCount].join(), rec0 = JSON.stringify(srsMap); tippe(r[2], r[2]); tippe(r[0], r[0]); o.nichtDoppelt = [S.ok, S.tries, userStats.dailyCount].join() === vor && JSON.stringify(srsMap) === rec0;
    tippe(r[1], r[3]); await w(480); o.nochmalFalsch = srsMap[makePairId(r[1])].level === 0; tippe(r[1], r[1]); tippe(r[3], r[3]); tippe(r[4], r[4]); o.morgen = srsMap[makePairId(r[1])].nextDue > Date.now() + 20 * 3600000; await weiter(); o.einmal = ende() && S.waves.length === 3;
    o.balken = balken.every((x, i) => !i || x >= balken[i - 1]) && balken.at(-1) === 100;
    start(20); while (!ende() && S.wave < 9) await runde(S.wave < 4 ? 3 : 0); /* genau zwölf Fehler */ o.hoechstens = S.waves.filter((x) => x.fehler).length === 2 && S.wrong.size > 10 && S.waves.filter((x) => x.fehler).flat().every((p) => S.wrong.has(makePairId(p)));
    /* zu wenige Wörter: auf fünf aufgefüllt, die aufgefüllten Karten zählen nicht, außer sie waren falsch */
    for (const n of [1, 2, 4, 7, 11]) { start(10, ALL.slice(0, n)); const echt = S.waves.flat().filter((p) => !p.wdh); o["fuenf" + n] = S.waves.length === Math.ceil(n / 5) && S.waves.every((x) => x.length === 5 && new Set(x.map(makePairId)).size === 5) && echt.length === n && new Set(echt.map(makePairId)).size === n; }
    start(10, ALL.slice(0, 2)); await runde(0); o.klein = ende() && S.waves.length === 1 && S.tries === 2 && S.ok === 2;
    start(10, ALL.slice(0, 2)); { const f = S.waves[0].find((p) => p.wdh), g = S.waves[0].find((p) => !p.wdh); tippe(f, g); await w(480); for (const p of S.waves[0]) tippe(p, p); await weiter(); o.fuellFehler = S.tries === 4 && S.ok === 3 && S.waves.length === 2 && S.waves[1].length === 5 && S.waves[1].some((p) => makePairId(p) === makePairId(f)); }
    paareZu(); for (const k of Object.keys(srsMap)) delete srsMap[k]; Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(alt); save.stats(); speech.speak = sprich; S.mode = modus; startSession(rubrik); vtHeute(); return o;
  });
  check(Object.values(fehlerRunde).every(Boolean), "Paare: Fehler kommen nach der letzten Runde von allein noch einmal, ohne doppelt zu zählen", JSON.stringify(fehlerRunde));
  // Wichtigste A1-Wörter: Liste vollständig, das Wichtigste zuerst, einfaches Deutsch, Lernstand an der vorhandenen Karte
  const a1 = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, alt = JSON.stringify(userStats), srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, sprich = speech.speak; speech.speak = () => {};
    const ids = A1_WICHTIG.map((x) => x.id), alle = new Set(ALL.map(makePairId)), tippe = () => { S.a1Tipp = 0; document.querySelector("#stage .pw-a1").click(); }, knopf = () => document.querySelector("#stage .pw-a1"), spalte = (id) => [...document.querySelectorAll(id + " .duo-card")];
    o.liste = ids.length >= 60 && ids.every((x) => alle.has(x)) && new Set(ids).size === ids.length && new Set(A1_WICHTIG.map((x) => x.de)).size === ids.length;
    for (const k of Object.keys(srsMap)) delete srsMap[k]; userStats.size = 10; userStats.matchText = true; S.mode = "match"; startSession(RUBRICS[1].id); o.aus = knopf().getAttribute("aria-pressed") === "false"; tippe(); knopf().click(); o.doppelt = S.rubric === "a1_wichtig";
    const im = () => S.queue.map(makePairId); o.erste = S.rubric === "a1_wichtig" && im().length === 10 && im().every((x) => ids.indexOf(x) < 10) && document.body.classList.contains("paare-voll") && knopf().getAttribute("aria-pressed") === "true";
    // lange Runden: das Wichtigste zuerst, nie zwei gleiche deutsche Karten und nie nur ein Paar in einer Runde
    o.lang = true; for (const n of [20, 50, 0]) for (let i = 0; i < 12; i++) { userStats.size = n; startSession("a1_wichtig"); o.lang = o.lang && im().length === (n || ids.length) && im().slice(0, 10).every((x) => ids.indexOf(x) < 10) && S.waves.every((r) => r.length > 1 && new Set(r.map((p) => cleanSpeakableText(paareText(p, "de")))).size === r.length); }
    userStats.size = 10; startSession("a1_wichtig");
    const p0 = S.waves[0][0], en = spalte("#col-r").find((b) => b.textContent === paareText(p0, "en")), de = spalte("#col-l").find((b) => b.textContent === paareText(p0, "de")); en.click(); de.click(); o.lernstand = !!srsMap[makePairId(p0)]; await w(800);
    for (const x of ids.slice(0, 10)) srsMap[x] = { level: 1, errors: 0, ease: 2.5, nextDue: Date.now() + 20 * 3600000 }; startSession("a1_wichtig"); const neu = im().filter((x) => !srsMap[x]); o.zweite = neu.length === 6 && neu.every((x) => ids.indexOf(x) < 16) && im().length === 10;
    srsMap[ids[40]] = { level: 1, errors: 0, ease: 2.5, nextDue: Date.now() - 1000 }; o.faellig = makePairId(a1Liste()[0]) === ids[40]; userStats.size = 0; o.ganz = a1Liste().length === ids.length && new Set(a1Liste().map(makePairId)).size === ids.length;
    const their = ALL.find((p) => p.en === "their"); o.einfach = paareText(their, "de") === "ihr / ihre (von mehreren)"; userStats.size = 10; tippe(); o.zurueck = S.rubric === RUBRICS[1].id && paareText(their, "de") === their.de;
    startSession(RUBRICS[2].id); startSession("a1_wichtig"); tippe(); o.kachel = S.rubric === RUBRICS[2].id; tippe(); S.vorA1 = "due"; for (const k of Object.keys(srsMap)) delete srsMap[k]; tippe(); o.leer = S.rubric === "cat_01_start"; startSession(RUBRICS[0].id, ALL.slice(0, 5)); o.fest = !knopf();
    paareZu(); for (const k of Object.keys(srsMap)) delete srsMap[k]; Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(alt); save.stats(); speech.speak = sprich; S.mode = modus; startSession(rubrik); vtHeute(); return o;
  });
  check(Object.values(a1).every(Boolean), "Paare: wichtigste A1-Wörter, Reihenfolge, Wiederholung, einfaches Deutsch, zurück zum Thema", JSON.stringify(a1));
  // A1-Grundlagen: 500 Paare, kleine Themen-Schalter, „Meine Fehler“ und das A1-Haus
  const haus = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, alt = JSON.stringify(userStats), srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, sprich = speech.speak; speech.speak = () => {};
    const leer = () => { for (const k of Object.keys(srsMap)) delete srsMap[k]; }, karte = (x, level, errors) => { srsMap[x.id] = { level, errors, ease: 2.5, nextDue: Date.now() + 9e7 }; };
    const thema = new Map(A1_WICHTIG.map((x) => [x.id, x.t])), alle = (q) => [...document.querySelectorAll(q)], tippe = () => { S.a1Tipp = 0; document.querySelector("#stage .pw-a1").click(); }, schalter = (k) => alle("#stage .a1-klein[data-thema]").find((b) => b.dataset.thema === k);
    o.anzahl = A1_WICHTIG.length === 500 && A1_THEMEN.length === 10 && A1_WICHTIG.every((x) => A1_THEMEN.some((t) => t[0] === x.t)) && A1_THEMEN.every((t) => A1_WICHTIG.filter((x) => x.t === t[0]).length >= 20);
    o.deutsch = A1_WICHTIG.every((x) => x.de.trim()) && new Set(A1_WICHTIG.map((x) => x.de)).size === 500;
    leer(); userStats.size = 10; userStats.a1Thema = ""; userStats.matchText = true; S.mode = "match"; startSession(RUBRICS[1].id); o.ohne = !document.querySelector("#stage .a1-schalter");
    tippe(); o.leiste = alle("#stage .a1-klein[data-thema]").length === 11 && schalter("").getAttribute("aria-pressed") === "true";
    o.themen = A1_THEMEN.every(([k]) => { schalter(k).click(); return S.queue.length === 10 && S.queue.every((p) => thema.get(makePairId(p)) === k) && schalter(k).getAttribute("aria-pressed") === "true" && alle("#stage .a1-klein.on").length === 1; });
    o.gemerkt = userStats.a1Thema === "u" && startSession(RUBRICS[1].id); tippe(); o.wieder = a1Thema() === "u" && S.queue.every((p) => thema.get(makePairId(p)) === "u");
    schalter("v").click(); [...S.queue].forEach((p) => judge(p, true, 5)); finish(); await w(60);
    const reihe = alle("#stage .a1-stock"), verben = reihe.find((b) => b.dataset.a1 === "v"), neu = verben.querySelectorAll("i.neu").length;
    o.haus = reihe.length === 10 && reihe[9].dataset.a1 === "g" && a1Stand().v.ok === 10 && a1Stand().alle.ok === 10 && neu >= 1 && alle("#stage i.neu").length === neu && /10/.test(document.querySelector("#stage .a1-boden").textContent);
    reihe.find((b) => b.dataset.a1 === "e").click(); o.stock = a1Thema() === "e" && S.queue.every((p) => thema.get(makePairId(p)) === "e");
    o.keineFehler = !schalter("x"); const vier = A1_WICHTIG.slice(20, 24); vier.forEach((x) => karte(x, 0, 2)); startSession("a1_wichtig"); schalter("x").click(); o.fehler = S.queue.length === 4 && S.queue.every(isWeak);
    vier.forEach((x) => karte(x, 1, 0)); o.fehlerWeg = a1Thema() === "" && startSession("a1_wichtig") && S.queue.length === 10; userStats.a1Thema = "<kaputt>"; o.robust = a1Thema() === "" && startSession("a1_wichtig");
    document.querySelector("#stage .a1-heim").click(); o.fenster = !$("modal").classList.contains("hidden") && alle("#modal-body .a1-stock").length === 10; alle("#modal-body .a1-stock")[9].click(); o.zu = $("modal").classList.contains("hidden") && a1Thema() === "g" && document.body.classList.contains("paare-voll");
    A1_WICHTIG.forEach((x) => karte(x, 1, 0)); o.nurErkannt = !/fertig|✓/.test(a1Haus()) && a1Stand().alle.ok === 500 && a1Stand().alle.fest === 0; A1_WICHTIG.forEach((x) => { srsMap[x.id].act = 1; }); o.fertig = /class="a1-haus fertig"/.test(a1Haus()) && (a1Haus().match(/✓/g) || []).length === 10 && startSession("a1_wichtig");
    paareZu(); leer(); Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(alt); save.stats(); speech.speak = sprich; S.mode = modus; startSession(rubrik); vtHeute(); return o;
  });
  check(Object.values(haus).every(Boolean), "Paare: 500 A1-Grundlagen, zehn Themen-Schalter, Meine Fehler, A1-Haus", JSON.stringify(haus));
  // Tagesplan aus den A1-Grundlagen, Steine in zwei Stufen, A1-Test mit Ergebnis je Thema
  const grund = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), o = {}, alt = JSON.stringify(userStats), srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, sprich = speech.speak, ansicht = vtEinfach() ? "einfach" : "alle", stufe = S.level; speech.speak = () => {};
    const leer = () => { for (const k of Object.keys(srsMap)) delete srsMap[k]; }, thema = new Map(A1_WICHTIG.map((x) => [x.id, x.t])), ids = [...thema.keys()], alle = (q) => [...document.querySelectorAll(q)], knopf = (t) => alle("#stage button, #modal-body button").find((b) => b.offsetParent && t.test(b.textContent));
    // Tagesplan: die ersten neuen Wörter kommen alle aus der Liste, in ihrer Reihenfolge, nichts doppelt, nichts verloren
    vtAnsicht("alle"); S.level = "alle"; leer(); vtOrderCache = null;
    const plan = vtNewOrder(), woerter = ids.filter((x) => plan.some((p) => makePairId(p) === x)); o.plan = woerter.length > 440 && plan.slice(0, woerter.length).every((p) => thema.has(makePairId(p))) && new Set(plan).size === plan.length;
    const rest = plan.slice(woerter.length).filter((p) => !A2_TEXT.has(makePairId(p))).map((p) => LEVELS.indexOf(p.level)); o.danach = rest.every((s, i) => !i || s >= rest[i - 1]); const pos = plan.slice(15, woerter.length).map((p) => ids.indexOf(makePairId(p))); o.folge = pos.every((x, i) => !i || x > pos[i - 1]);
    o.angebot = vtNewCandidates(5).every((p) => thema.has(makePairId(p)));
    // Das Thema gilt nur in „Paare“
    userStats.size = 10; userStats.a1Thema = "s"; S.mode = "write"; startSession("a1_wichtig"); o.schreibenAlle = new Set(S.queue.map((p) => thema.get(makePairId(p)))).size > 1; S.mode = "match"; startSession("a1_wichtig"); o.paareThema = S.queue.every((p) => thema.get(makePairId(p)) === "s");
    // Steine: erkannt = blass, selbst geschrieben = kräftig
    a1Wahl("v"); [...S.queue].forEach((p) => judge(p, true, 5)); finish(); o.blass = a1Stand().v.ok === 10 && a1Stand().v.fest === 0; const k = knopf(/10 Paare selbst schreiben/); o.knopf = !!k; k.click();
    const sichtbar = () => { const r = $("stage").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight * 0.6; }; o.obenSchreiben = sichtbar(); o.schreiben = S.mode === "write" && S.queue.length === 10 && S.queue.every((p) => thema.get(makePairId(p)) === "v") && !document.body.classList.contains("paare-voll");
    [...S.queue].forEach((p) => judge(p, true, 5)); S.idx = S.queue.length; finish(); o.fest = a1Stand().v.fest === 10 && alle("#stage .a1-haus i.neu").length > 0 && !knopf(/selbst schreiben/);
    // A1-Test: 40 Fragen, vier je Thema, jede einmal; Ungeübtes bleibt ungeübt, außer man tippt es richtig ein
    leer(); userStats.a1Test = undefined; delete userStats.a1Test; userStats.dir = "de-en"; openA1Haus(); alle("#modal-body .a1-testknopf")[0].click(); const q = S.queue.map((p) => thema.get(makePairId(p)));
    o.test = S.mode === "exam" && q.length === 40 && A1_THEMEN.every(([t]) => q.filter((x) => x === t).length === 4) && new Set(S.queue.map(makePairId)).size === 40 && $("modal").classList.contains("hidden") && /A1-Test/.test($("stage").textContent);
    o.obenTest = sichtbar() && $("mode-title").textContent === "A1-Test"; o.kurz = S.queue.every((p, i) => i % 3 !== 2 || (!vtIsPhrase(p) && p.en.split(" ").length <= 2)); const da = S.queue.map((p) => ({ ...p })), tippt = [];
    // Auswahl für alle 500: vier verschiedene Antworten, falsche aus demselben Thema, keine mit derselben deutschen Bedeutung
    const karten = new Map(ALL.map((p) => [makePairId(p), p])); o.auswahl = ids.every((x) => { const p = karten.get(x), l = choices(p, "en", 4, a1Falsche(p)); return l.length === 4 && l.includes(p) && new Set(l.map((c) => c.en.toLowerCase())).size === 4 && l.every((c) => c === p || (thema.get(makePairId(c)) === thema.get(x) && ![...a1Teile(c)].some((d) => a1Teile(p).has(d)) && !answerCheck(c.en, p, "de-en", false))); });
    o.tschuess = !a1Falsche(ALL.find((p) => p.en === "goodbye" && thema.has(makePairId(p)))).some((p) => p.en === "bye") && !a1Falsche(ALL.find((p) => p.en === "man" && thema.has(makePairId(p)))).some((p) => p.en === "husband");
    for (let i = 0; i < 40; i++) { const p = da[i], falsch = ["f", "w"].includes(thema.get(makePairId(p))); if (S.idx !== i) { o.haengt = false; break; }
      if ($("answer")) { $("answer").value = falsch ? "qqqq" : cleanSpeakableText(p.en); if (!falsch) tippt.push(makePairId(p)); $("ok").click(); } else { const b = alle("#opts button"), r = b.find((x) => x.textContent === p.en); (falsch ? b.find((x) => x !== r) : r).click(); } await w(230); }
    o.ergebnis = userStats.a1Test && userStats.a1Test.ok === 32 && userStats.a1Test.n === 40 && /32 von 40 richtig/.test($("stage").textContent) && alle("#stage .a1-ergebnis .a1-stock").length === 10 && ["f", "w"].includes(alle("#stage .a1-ergebnis .a1-stock")[0].dataset.a1) && /Fragen|Eigenschaften/.test((knopf(/^Jetzt üben/) || {}).textContent);
    o.stand = Object.keys(srsMap).length === tippt.length && tippt.every((x) => srsMap[x] && a1Fest(srsMap[x]));
    knopf(/^Jetzt üben/).click(); o.ueben = S.mode === "match" && ["f", "w"].includes(a1Thema()) && !S.a1Test; o.dach = /32\/40/.test(a1Haus()); userStats.a1Test = { ok: "<b>", n: 0 }; o.kaputt = a1TestStand() === null && !/NaN|undefined/.test(a1Haus());
    S.mode = "exam"; startSession("a1_wichtig"); o.normalerTest = !S.a1Test && S.queue.length === 10;
    paareZu(); leer(); Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(alt); save.stats(); speech.speak = sprich; S.mode = modus; S.level = stufe; vtAnsicht(ansicht); vtOrderCache = null; startSession(rubrik); vtHeute(); return o;
  });
  check(Object.values(grund).every(Boolean), "A1-Grundlagen: Tagesplan zuerst aus der Liste, blasse und kräftige Steine, A1-Test je Thema", JSON.stringify(grund));
  const saetze = await page.evaluate(() => {
    const o = {}, leer = () => { for (const k of Object.keys(srsMap)) delete srsMap[k]; }, kann = (l, n) => l.slice(0, n).forEach((id) => { srsMap[id] = { level: 1, errors: 0, wrong: 0, act: 0, nextDue: Date.now() + 9e8 }; });
    const ids = A1_WICHTIG.map((x) => x.id), idx = vtPairIndex(), knopf = (r, wo = "#stage") => [...document.querySelectorAll(wo + " button")].find((b) => b.offsetParent && r.test(b.textContent)), stats = JSON.stringify(userStats), sprich = speech.speak, stufe = S.level, srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, ansicht = vtEinfach() ? "einfach" : "alle"; speech.speak = () => {}; vtAnsicht("alle");
    const bauen = (gut) => { const en = S.queue[S.idx][0].split(" "); (gut ? en : [...en].reverse()).forEach((w) => [...document.querySelectorAll("#bld-bank button")].find((b) => b.textContent === w && b.style.visibility !== "hidden").click()); knopf(/^Prüfen/).click(); };
    const weiter = () => { TimerManager.clearAll(); S.idx += 1; S.locked = false; renderBuilder(); };
    leer(); userStats.a1Saetze = []; userStats.plan = null; userStats.size = 10; userStats.newPerDay = 5; S.level = "alle";
    // Sätze: genug da, jeder nur aus Wörtern der Liste, nie einer mit anderer Bedeutung
    const alle = a1SatzAlle(), drin = new Set(ids); o.menge = alle.length >= 250; o.nurListe = alle.every((s) => s.braucht.length && s.braucht.flat().every((id) => drin.has(id)) && s.de.trim()); o.keineFalschen = !alle.some((s) => /leaves are|a spring|have a cold/.test(s.en));
    o.anfang = !a1SatzRunde().length; openA1Haus(); o.anfangKnopf = !knopf(/^💬/, "#modal-body") && Boolean(knopf(/Hören/, "#modal-body")) && /20 erkannten Paaren/.test($("modal-body").textContent); closeModal();
    kann(ids, 40); const s40 = a1SatzStand(), r40 = a1SatzRunde(); o.neuesWort = r40.length === 5 && r40.filter((s) => s.neu).every((s) => s.neu.de && s.neu.en && !srsMap[s.braucht.flat().find((id) => A1_TEXT.get(id).de === s.neu.de)]) && s40.frei.length + r40.filter((s) => s.neu).length >= 5;
    kann(ids, 200); const s200 = a1SatzStand(); o.waechst = s200.frei.length > s40.frei.length + 20 && s200.frei.every((s) => s.braucht.every((b) => b.some((id) => srsMap[id])));
    // Runde aus dem Haus: falsch gebaut kommt noch einmal, richtig gebaut wird gemerkt, der Lernstand der Wörter bleibt
    const vor = JSON.stringify(srsMap); openA1Haus(); knopf(/\d+ Sätze/, "#modal-body").click(); o.runde = S.mode === "builder" && S.queue.length === 10 && !$("bld-lv") && $("mode-title").textContent === "A1-Sätze bauen";
    { const r = $("stage").getBoundingClientRect(); o.oben = r.top >= 0 && r.top < innerHeight * 0.6; }
    const erster = S.queue[0][0]; bauen(false); o.falsch = /Richtig/.test($("fb").textContent) && S.queue.length === 11 && S.queue[10][0] === erster && !userStats.a1Saetze.length; weiter(); bauen(true); o.richtig = /Perfekt/.test($("fb").textContent) && userStats.a1Saetze.length === 1; weiter();
    while (S.idx < S.queue.length) { bauen(true); weiter(); } o.gemerkt = userStats.a1Saetze.length === 10 && JSON.stringify(srsMap) === vor && /10 von \d+ freien/.test($("stage").textContent);
    knopf(/Nächste Sätze/).click(); o.andere = S.queue.length === 10 && S.queue.every((x) => !userStats.a1Saetze.includes(x[0]));
    userStats.a1Saetze = "<b>"; o.kaputt = a1SatzRunde().length === 10; userStats.a1Saetze = [];
    S.mode = "builder"; restartMode(); o.normal = !S.a1Satz && Boolean($("bld-lv")) && S.queue[0].length === 4;
    // Tagesplan: Fragewörter sind neue Wörter; nach den neuen Wörtern ein ganzer Satz, jeden Tag ein anderer
    leer(); vtOrderCache = null; const reihe = new Set(vtNewOrder().map(makePairId)), fw = ids.filter((id) => a1FrageWort(idx.get(id))); o.frage = fw.length >= 7 && fw.every((id) => reihe.has(id)); o.ganz = ids.every((id) => reihe.has(id) || vtIsPhrase(idx.get(id)));
    const pl = vtPlan(); pl.fresh = vtNewOrder().slice(0, 5).map(makePairId); kann(pl.fresh, 5); pl.sent = true; const st = vtPlanState(), p = a1SatzHeute(); o.schritt = st.step === "satz" && st.label === "1 neuer Satz";
    vtPlanNext(); o.zeigen = $("modal-body").textContent.includes(p.en) && /ganzer Satz/.test($("modal-body").textContent); knopf(/Bauen/, "#modal-body").click(); o.planRunde = S.planStep === "satz" && S.queue.length === 1 && $("mode-title").textContent === "Satz des Tages";
    bauen(true); const r = srsMap[makePairId(p)]; o.karte = Boolean(r) && r.level >= 1 && !r.act; weiter(); o.fertig = vtPlanState().step === "done" && Boolean($("vt-plan-next")); const morgen = a1SatzHeute(); o.naechster = Boolean(morgen) && morgen !== p; userStats.newPerDay = 0; userStats.plan = null; o.aus = vtPlanState().step !== "satz"; userStats.newPerDay = 5;
    o.punkte = ["hello my name is", "Hello, my name is...", "Hello, my name is …"].every((e) => isCorrectAnswer(e, ALL.find((q) => q.en === "Hello, my name is …"), "de-en")) && !isCorrectAnswer("hello my name", ALL.find((q) => q.en === "Hello, my name is …"), "de-en");
    // Unterwegs hören: der Reihe nach, mit Beispielsatz, merkt sich die Stelle
    const gesagt = []; speech.speak = (x, w) => { gesagt.push([x, w && w.lang]); }; delete userStats.a1Hoer; kann(ids, 30); openCoach("a1"); o.hoeren = $("c-src").value === "a1" && $("c-count").textContent === "Wort 1 / 500" && $("c-en").textContent === "I"; [...document.querySelectorAll("#c-ctl button")][2].click(); [...document.querySelectorAll("#c-ctl button")][2].click(); closeModal(); openCoach("a1"); o.stelle = $("c-count").textContent === "Wort 3 / 500"; knopf(/Starten/, "#c-ctl").click(); o.sagt = gesagt.length === 1 && gesagt[0][1] === "de" && !/[()/]/.test(gesagt[0][0]);
    const wahl = (v) => { $("c-src").value = v; $("c-src").dispatchEvent(new Event("change")); }; wahl("a1blass"); o.blasse = /\/ (2\d|3\d)$/.test($("c-count").textContent); closeModal(); leer(); openCoach(); o.wieFrueher = $("c-src").value === "pool"; wahl("a1blass"); o.keinBlasser = $("c-src").value === "a1" && /500$/.test($("c-count").textContent); closeModal();
    paareZu(); leer(); Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(stats); save.stats(); speech.speak = sprich; S.mode = modus; S.level = stufe; vtAnsicht(ansicht); vtOrderCache = null; startSession(rubrik); vtHeute(); return o;
  }).catch((e) => ({ fehler: !1, text: e.message.slice(0, 300) }));
  check(Object.values(saetze).every(Boolean) && !("fehler" in saetze), "A1-Sätze aus bekannten Wörtern, Satz des Tages im Tagesplan, A1-Grundlagen unterwegs hören", JSON.stringify(saetze));
  // A2-Haus: eigene Liste, eigener Stand, Wechsel, drei Formen, Test, Sätze, Tagesplan nach A1, Hören
  const a2 = await page.evaluate(() => {
    const o = {}, leer = () => { for (const k of Object.keys(srsMap)) delete srsMap[k]; }, kann = (l) => l.forEach((id) => { srsMap[id] = { level: 1, errors: 0, wrong: 0, act: 0, nextDue: Date.now() + 9e8 }; }), knopf = (r, wo = "#stage") => [...document.querySelectorAll(wo + " button")].find((b) => b.offsetParent && r.test(b.textContent));
    const stats = JSON.stringify(userStats), sprich = speech.speak, stufe = S.level, srs = JSON.stringify(srsMap), modus = S.mode, rubrik = S.rubric, ansicht = vtEinfach() ? "einfach" : "alle"; speech.speak = () => {}; vtAnsicht("alle"); leer(); S.level = "alle";
    const A = HAUS.a1_wichtig, B = HAUS.a2_wichtig, idx = vtPairIndex(), ids = A2_WICHTIG.map((x) => x.id), eins = A1_WICHTIG.map((x) => x.id), da = () => S.queue.map(makePairId), titel = (id) => $("modal-title").textContent.includes(id);
    ["a2Thema", "a2Test", "a2Hoer", "a2Saetze", "a1Thema", "a1Hoer", "haus"].forEach((k) => delete userStats[k]); Object.assign(userStats, { size: 10, matchText: true, plan: null, newPerDay: 5 });
    o.liste = ids.length === 500 && new Set(ids).size === 500 && ids.every((x) => idx.has(x) && !A1_TEXT.has(x)) && new Set(A2_WICHTIG.map((x) => x.de)).size === 500 && A2_WICHTIG.every((x) => x.de.trim() && B.themen.some((z) => z[0] === x.t)) && B.themen.length === 10 && B.themen.every(([k]) => A2_WICHTIG.filter((x) => x.t === k).length >= 30);
    o.satzDa = A2_WICHTIG.every((x) => vtIsPhrase(idx.get(x.id)) || idx.get(x.id).en.split(" ").length > 2 || exampleFor(idx.get(x.id)));
    // „Paare“: erst A1, mit ⇄ ins andere Haus und zurück; jedes Haus merkt sich sein Thema
    S.mode = "match"; startSession("a1_wichtig"); a1Wahl("v"); document.querySelector("#stage .a1-stufe").click(); o.wechsel = S.rubric === "a2_wichtig" && da().every((x) => ids.indexOf(x) >= 0 && ids.indexOf(x) < 10) && /A2 · 500/.test(document.querySelector("#stage .pw-a1").textContent) && document.querySelectorAll("#stage .a1-klein[data-thema]").length === 11;
    a1Wahl("p"); o.formen = da().every((x) => A2_TEXT.get(x).t === "p") && /–/.test($("stage").textContent); document.querySelector("#stage .a1-stufe").click(); o.zurueck = S.rubric === "a1_wichtig" && a1Thema() === "v" && a1Thema(B) === "p"; document.querySelector("#stage .a1-stufe").click(); o.gemerkt = userStats.haus === "A2" && a1Thema() === "p";
    startSession(RUBRICS[1].id); o.bleibt = /A2/.test(document.querySelector("#stage .pw-a1").textContent); S.a1Tipp = 0; document.querySelector("#stage .pw-a1").click(); o.knopf = S.rubric === "a2_wichtig"; S.a1Tipp = 0; document.querySelector("#stage .pw-a1").click(); o.heim = S.rubric === RUBRICS[1].id;
    // Fenster: Umschalten oben, der Stand bleibt getrennt
    kann(ids.slice(0, 30)); kann(eins.slice(0, 7)); openA1Haus(); o.haus = titel("A2") && a1Stand(A).alle.ok === 7 && a1Stand(B).alle.ok === 30 && /30\/500/.test($("modal-body").textContent); knopf(/A1-Haus/, "#modal-body").click(); o.hausA1 = titel("A1") && userStats.haus === "A1"; knopf(/A2-Haus/, "#modal-body").click(); o.hausA2 = titel("A2") && document.querySelectorAll("#modal-body .a1-stock").length === 10;
    // Drei Formen schreiben
    const go = idx.get(A2_WICHTIG.find((x) => / – went – /.test(x.id)).id), be = idx.get(A2_WICHTIG.find((x) => /was\/were/.test(x.id)).id); o.schreiben = ["go – went – gone", "go went gone", "go, went, gone", "Go - went - gone"].every((x) => isCorrectAnswer(x, go, "de-en")) && ["be was been", "be were been", "be was/were been", "be was were been"].every((x) => isCorrectAnswer(x, be, "de-en")) && !["go went went", "went", "go gone went", "go went"].some((x) => isCorrectAnswer(x, go, "de-en"));
    // Test: 40 Fragen, eigenes Ergebnis; Antworten immer vier verschiedene, das andere Haus bleibt unberührt
    userStats.dir = "de-en"; knopf(/Test/, "#modal-body").click(); o.test = S.mode === "exam" && S.rubric === "a2_wichtig" && S.queue.length === 40 && $("mode-title").textContent === "A2-Test" && B.themen.every(([k]) => da().filter((x) => A2_TEXT.get(x).t === k).length === 4);
    o.auswahl = ids.every((x) => { const p = idx.get(x), l = choices(p, "en", 4, a1Falsche(p)); return l.length === 4 && l.includes(p) && new Set(l.map((q) => q.en)).size === 4; });
    const alt = JSON.stringify(userStats.a1Test); [...S.queue].forEach((p, i) => { judge(p, i % 4 !== 0, 5); }); S.idx = S.queue.length; finish(a1TestErgebnis()); o.ergebnis = userStats.a2Test && userStats.a2Test.ok === 30 && JSON.stringify(userStats.a1Test) === alt && Boolean(knopf(/A2-Test noch einmal/));
    // Sätze: nur Wörter aus beiden Listen, mindestens ein A2-Wort
    leer(); const alle = a1SatzAlle(B); o.saetze = alle.length >= 300 && alle.every((s) => s.de.trim() && s.braucht.length && s.braucht.every((b) => b.length && b.every((id) => A2_TEXT.has(id)))) && !alle.some((s) => /forester|leaves fall|in the boot|dates are|wither|a fly/i.test(s.en)); kann(ids.slice(0, 300)); a1SatzLos(null, false, B); o.satzRunde = S.mode === "builder" && S.rubric === "a2_wichtig" && S.queue.length === 10 && $("mode-title").textContent === "A2-Sätze bauen";
    { const w = S.queue[0][0].split(" "); w.forEach((x) => [...document.querySelectorAll("#bld-bank button")].find((b) => b.textContent === x && b.style.visibility !== "hidden").click()); knopf(/^Prüfen/).click(); o.satzGemerkt = userStats.a2Saetze.length === 1; TimerManager.clearAll(); }
    // Tagesplan: erst alle A1-Grundlagen, dann A2, dann der übrige Wortschatz
    leer(); vtOrderCache = null; const reihe = vtNewOrder().map(makePairId), art = reihe.map((x) => (A1_TEXT.has(x) ? 1 : A2_TEXT.has(x) ? 2 : 3)), grund = art.filter((x) => x < 3).length; o.reihe = art.every((x, i, l) => !i || x >= l[i - 1]) && grund > 850 && A2_WICHTIG.every((x) => x.t !== "p" || reihe.includes(x.id)); o.satzTag = A1_TEXT.has(makePairId(a1SatzHeute())); kann(eins); const p = a1SatzHeute(); o.satzTag2 = A2_TEXT.has(makePairId(p)) && !/ – /.test(p.en);
    // Nach einem fast fertigen A1-Haus lädt der Abschluss zu A2 ein
    a1Wahl("", A); [...S.queue].forEach((x) => judge(x, true, 5)); finish(); const k = knopf(/Weiter mit A2/); o.weiter = Boolean(k); if (k) k.click(); o.weiterA2 = S.rubric === "a2_wichtig";
    delete userStats.a2Hoer; openCoach("a2"); o.hoeren = $("c-src").value === "a2" && $("c-count").textContent === "Wort 1 / 500" && /A2/.test($("c-rubric").textContent); [...document.querySelectorAll("#c-ctl button")][2].click(); closeModal(); openCoach("a1"); o.hoerenA1 = $("c-count").textContent === "Wort 1 / 500"; closeModal(); openCoach("a2"); o.stelle = $("c-count").textContent === "Wort 2 / 500"; closeModal();
    Object.assign(userStats, { haus: "<b>", a2Thema: 7, a2Test: { ok: "x" }, a2Saetze: "<b>", a2Hoer: -4 }); S.rubric = RUBRICS[1].id; o.kaputt = hausJetzt() === A && a1Thema(B) === "" && a1TestStand(B) === null && a1SatzFertig(B).size === 0; openCoach("a2"); o.kaputtHoeren = $("c-count").textContent === "Wort 1 / 500"; closeModal();
    paareZu(); leer(); Object.assign(srsMap, JSON.parse(srs)); save.srs(); userStats = JSON.parse(stats); save.stats(); speech.speak = sprich; S.mode = modus; S.level = stufe; vtAnsicht(ansicht); vtOrderCache = null; startSession(rubrik); vtHeute(); return o;
  }).catch((e) => ({ fehler: !1, text: e.message.slice(0, 300) }));
  check(Object.values(a2).every(Boolean) && !("fehler" in a2), "A2-Haus: 500 Paare, Wechsel, drei Formen, Test, Sätze, Tagesplan nach A1, Hören", JSON.stringify(a2));
  check(paare.dark === "neutral blau rotrot grüngrün blass" && paare.light === paare.dark, "Paare: blau, rot, grün und blass in beiden Designs", JSON.stringify(paare));
  check(await noHScroll(page), "„Heute“ passt in die Breite");
  check(!errors.length, "„Heute“ ohne Skriptfehler", errors.join("; ").slice(0, 300));
  await ctx.close();
});
// 11) Heute fällig: fällige Lernkarten (Lernpfad) und Sätze (Uni-Start) erscheinen im Tagesplan
await step("Heute fällig", async () => {
  const ctx = await browser.newContext(contextOptions());
  await ctx.addInitScript(() => { window.__vtAnsicht = "alle"; }); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
  await ctx.addInitScript(mockSpeech, "normal");
  await ctx.addInitScript((past) => {
    if (sessionStorage.getItem("vt_test_due")) return;
    sessionStorage.setItem("vt_test_due", "1");
    const card = { due: past, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0, reps: 1, lapses: 0, learning_steps: 0, state: 2, last_review: past };
    localStorage.setItem("academy.v1", JSON.stringify({ cards: { hello: { de: "hallo", card }, house: { de: "Haus", card } }, uniDesk: { review: { 0: { rank: 0, on: "2000-01-01" } } } }));
  }, new Date(Date.now() - 3 * 86400000).toISOString());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL_APP, { waitUntil: "load" });
  await page.waitForTimeout(800);
  const vp = page.viewportSize() || { width: 400, height: 800 };
  await page.mouse.click(Math.round(vp.width / 2), Math.round(vp.height / 2));
  await page.waitForTimeout(2200);
  // Lernpfad-Daten vorhanden, Neuigkeiten noch nie gesehen (Update von einer älteren Version): einmal der Hinweis
  const upd = await page.evaluate(() => { const b = document.getElementById("vt-upd-done"); return b ? b.innerText.replace(/\s+/g, " ") : ""; });
  check(/App aktualisiert/.test(upd), "Update mit nur Lernpfad-Daten: einmal „App aktualisiert“", upd.slice(0, 100) || "kein Hinweis");
  await page.evaluate(() => { const b = document.querySelector("#vt-upd-done button"); if (b) b.click(); });
  const knopf = (id) => page.evaluate((i) => { const b = document.getElementById(i); return b && !b.hidden && b.offsetWidth > 0 ? b.textContent : ""; }, id);
  const offen = () => page.evaluate(() => ({ kurs: document.body.classList.contains("course-open"), uni: document.body.classList.contains("ud-open") }));
  const ueben = async () => { await page.evaluate(() => document.querySelector('#app-nav [data-nav="practice"]').click()); await page.waitForTimeout(700); };
  check((await knopf("btn-quick-pathdue")) === "🗺️ Lernpfad (2)", "Tagesplan zeigt fällige Lernpfad-Karten", await knopf("btn-quick-pathdue"));
  check((await knopf("btn-quick-unidue")) === "🏫 Uni-Start (1)", "Tagesplan zeigt fällige Uni-Start-Sätze", await knopf("btn-quick-unidue"));
  check(!(await offen()).kurs && await noHScroll(page), "App startet im Üben, ohne seitliches Wischen");
  await page.click("#btn-quick-pathdue"); await page.waitForTimeout(900);
  const kurs = await page.evaluate(() => (document.getElementById("vp") || {}).innerText || "");
  check((await offen()).kurs && /FSRS/.test(kurs), "Knopf startet die Lernkarten-Runde im Lernpfad", kurs.replace(/\s+/g, " ").slice(0, 80));
  await ueben();
  await page.click("#btn-quick-unidue"); await page.waitForTimeout(900);
  check((await offen()).uni, "Knopf öffnet die Wiederholung im Uni-Start");
  const gewaehlt = await page.evaluate(() => { const b = [...document.querySelectorAll("#vp button")].find((x) => x.textContent.trim() === "Hello."); if (b) b.click(); return !!b; });
  await page.waitForTimeout(800);
  await ueben();
  check(gewaehlt && !(await knopf("btn-quick-unidue")) && !!(await knopf("btn-quick-pathdue")), "Nach richtiger Antwort zählt der Tagesplan neu", "Uni-Start: " + ((await knopf("btn-quick-unidue")) || "erledigt"));
  const fremd = await page.evaluate(() => Object.keys(vtRoh).filter((k) => localStorage.getItem(k) !== vtRoh[k])).catch((e) => [e.message]); check(!fremd.length, "Eigenes Speichern gilt nicht als fremdes Fenster (kein grundloses Neuladen)", fremd.join(", "));
  check(errors.length === 0 && !(await errorBanner(page)), "Keine Skriptfehler", errors.join(" | ").slice(0, 300));
  await ctx.close();
});

// 11b) Stimmenwahl: Hochdeutsch und britisches Englisch zuerst, auch wenn das Gerät andere Stimmen vorher nennt oder „de_DE“ schreibt
await step("Stimmenwahl", async () => {
  const { ctx, page } = await openApp("normal");
  const r = await page.evaluate(() => {
    const waehle = (liste) => { speechSynthesis.getVoices = () => liste.map(([name, lang]) => ({ name, lang, localService: true, voiceURI: name })); speech.preferredVoiceDe = speech.preferredVoiceEn = ""; speech.loadVoices(); return [speech.selectedVoiceDe && speech.selectedVoiceDe.name, speech.selectedVoiceEn && speech.selectedVoiceEn.name].join(" + "); };
    return [
      waehle([["Ingrid Online (Natural)", "de-AT"], ["Aria Online (Natural)", "en-US"], ["Katja Online (Natural)", "de-DE"], ["Sonia Online (Natural)", "en-GB"]]),
      waehle([["Deutsch Österreich", "de_AT"], ["Deutsch Deutschland", "de_DE"], ["English US", "en_US"], ["English UK", "en_GB"]]),
      waehle([["Ingrid Online (Natural)", "de-AT"], ["English US", "en-US"]]),
    ];
  });
  const soll = ["Katja Online (Natural) + Sonia Online (Natural)", "Deutsch Deutschland + English UK", "Ingrid Online (Natural) + English US"];
  check(JSON.stringify(r) === JSON.stringify(soll), "Stimmenwahl: Hochdeutsch und britisches Englisch zuerst", r.join(" · "));
  await ctx.close();
});

// 12) Offline (nur Chromium: Service Worker lässt sich hier zuverlässig prüfen)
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
// Fehlerliste für die automatische Meldung (Issue), siehe .github/workflows/pruefung.yml
if (process.env.GITHUB_ACTIONS && fails.length) {
  fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true });
  const live = process.env.BASE_URL ? " (Live-Seite)" : "";
  fs.writeFileSync(path.join(ROOT, "ergebnis", `${BROWSER}-${PROFIL}${live ? "-live" : ""}.md`),
    [`### ❌ ${BROWSER} · ${PROFIL}${live}`, "", ...fails.map((f) => `- **${f.name}**${f.detail ? ": " + String(f.detail).replace(/\n/g, " ").slice(0, 3000) : ""}`), ""].join("\n"));
}
if (process.env.GITHUB_ACTIONS) for (const f of fails) console.log(`::error title=${BROWSER} ${PROFIL}: ${f.name.replace(/[:,\n]/g, " ")}::${(f.detail || "fehlgeschlagen").replace(/\n/g, " ").slice(0, 300)}`);
process.exit(fails.length ? 1 : 0);
