// Robustheit: Die App mit gestörtem Speicher, kaputten Daten, falscher Uhr und sehr großem Lernstand
// starten und bedienen. Erwartet wird: Die App startet, alle Bereiche öffnen, die Übungsmodi laufen ohne
// Skriptfehler, kein „NaN“, „undefined“ oder „Invalid Date“ auf dem Bildschirm. Bei vollem oder gesperrtem
// Speicher muss die App genau davor warnen (sonst ginge der Lernstand unbemerkt verloren). Auf einem langsamen
// Handy (Prozessor gebremst) darf die Prüfung beim Start keinen falschen Fehler anzeigen.
// Aufruf: node tests/robust.mjs [chromium|firefox|webkit]   (ROBUST_ALLE=1: in jedem Fall alle Übungsmodi)
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modiTest } from "./modi.mjs";
const require = createRequire(import.meta.url);
const pw = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BR = process.argv[2] || "chromium";
const ALLE = process.env.ROBUST_ALLE === "1";
const NUR = process.env.ROBUST_NUR || ""; // nur Fälle, deren Name diesen Text enthält (zum gezielten Nachprüfen)
const PLAN = /Heute lernen|ERLEDIGT/i; // Tagesplan: etwas zu lernen oder alles geschafft
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
  const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_APP = `http://127.0.0.1:${server.address().port}/index.html?direkt`;
const browser = await pw[BR].launch(BR === "chromium" && process.getuid && process.getuid() === 0 ? { args: ["--no-sandbox"] } : {});
console.log(`Robustheit: ${BR} · ${URL_APP} · ${browser.version()}`);

const results = [];
const note = (s, n, d = "") => { results.push({ status: s, name: n, detail: d }); console.log(`${s.padEnd(5)} ${n}${d ? " – " + d : ""}`); };
const check = (c, n, d = "") => note(c ? "OK" : "FEHL", n, d);

function mock() {
  window.confirm = () => true; window.alert = () => {};
  const ss = { speaking: false, pending: false, paused: false, getVoices: () => [{ name: "EN", lang: "en-GB", localService: true }, { name: "DE", lang: "de-DE", localService: true }],
    speak(u) { setTimeout(() => { u.onstart && u.onstart({}); u.onend && u.onend({}); }, 20); }, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, "speechSynthesis", { value: ss, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
}
async function open({ setup, arg, state, time, tz } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, timezoneId: tz || "Europe/Berlin", ...(state ? { storageState: state } : {}) });
  if (time) { await ctx.clock.install({ time }); }
  await ctx.addInitScript(() => { window.__vtAnsicht = "alle"; }); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
  await ctx.addInitScript(mock);
  if (setup) await ctx.addInitScript(setup, arg);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL_APP);
  if (time) await ctx.clock.resume();
  await page.waitForTimeout(900);
  await page.mouse.click(200, 400);
  await page.waitForTimeout(1800);
  return { ctx, page, errors };
}
const banner = (p) => p.evaluate(() => { const b = document.getElementById("runtime-error-banner"); return b && !b.classList.contains("hidden") ? document.getElementById("runtime-error-text").textContent : ""; });
const hideBanner = (p) => p.evaluate(() => { const b = document.getElementById("runtime-error-banner"); if (b) b.classList.add("hidden"); });
const badText = (p) => p.evaluate(() => { const m = document.body.innerText.match(/.{0,40}(\bNaN\b|\bundefined\b|Invalid Date|\bInfinity\b).{0,40}/); return m ? m[0].replace(/\s+/g, " ") : ""; });

async function tour(page) {
  const out = [], bad = [];
  const t = async (name, fn) => {
    try { await page.evaluate(fn); await page.waitForTimeout(700); } catch (e) { out.push(name + ": " + e.message.split("\n")[0]); }
    const b = await badText(page); if (b) bad.push(name + ": „" + b + "“");
  };
  await t("Üben", () => {});
  await t("Uni-Start", () => document.getElementById("unilink").click());
  await t("Lernpfad", () => document.getElementById("btn-w-a12").click());
  await t("Lektion", () => { const b = [...document.querySelectorAll("button")].find((x) => /LEKTION STARTEN/i.test(x.innerText)); b && b.click(); });
  await t("zurück zu Üben", () => { const b = [...document.querySelectorAll("#app-nav button")].find((x) => x.innerText.trim() === "Üben"); b && b.click(); });
  await t("Statistik", () => { const b = document.getElementById("btn-stats"); b && b.click(); });
  await t("Fenster zu", () => { const b = document.getElementById("modal-close"); b && b.click(); });
  await t("Einfache Ansicht „Heute“", () => { vtAnsicht("einfach"); if (!document.querySelector("#heute-los button, .heute-fertig")) throw new Error("„Heute“ ist leer"); });
  await t("volle Ansicht", () => { vtAnsicht("alle"); });
  await t("Selbsttest", () => { window.__diag = runDiagnostics(); });
  return { out, bad };
}
let modiListe = null, nr = 0;
async function scenario(name, opts = {}, expect = {}) {
  if (NUR && !name.includes(NUR)) return;
  const { ctx, page, errors } = await open(opts);
  try {
    const ok0 = await page.evaluate((re) => !!document.getElementById("app-nav") && new RegExp(re, "i").test(document.body.innerText), PLAN.source);
    check(ok0, name + ": App startet und zeigt den Tagesplan");
    if (expect.warnung) {
      // Warnung kommt beim Start oder spätestens beim ersten Speichern
      let w = await banner(page);
      if (!w) { await page.evaluate(() => { try { saveState && saveState(); } catch (_) {} }); await page.waitForTimeout(300); w = await banner(page); }
      if (!w) { await modiTest(page, { check: () => {}, note: () => {}, errors: [], schritte: 2, seed: 3, nurModi: modiListe ? modiListe.slice(0, 1) : null }); w = await banner(page); }
      check(expect.warnung.test(w), name + ": App warnt, dass der Lernstand nicht gespeichert wird", w.slice(0, 160));
      await hideBanner(page);
    }
    const { out, bad } = await tour(page);
    check(!out.length, name + ": Bereiche öffnen", out.join(" | "));
    const sub = [];
    const nur = ALLE || !modiListe ? null : modiListe.filter((_, i) => i % 6 === nr % 6); // je Fall jeder sechste Modus, reihum: alle Modi kommen mehrfach dran
    nr++;
    await modiTest(page, { check: (c, n, d) => { if (!c) sub.push(n + (d ? " – " + d : "")); }, note: () => {}, errors, schritte: 3, seed: 11 + nr, nurModi: nur });
    if (expect.warnung) await hideBanner(page);
    const b2 = await badText(page); if (b2) bad.push("nach den Übungen: „" + b2 + "“");
    check(!sub.length, name + ": Übungsmodi" + (nur ? " (" + nur.length + " von " + modiListe.length + ")" : ""), sub.slice(0, 3).join(" | ").slice(0, 400));
    check(!bad.length, name + ": kein NaN/undefined/Invalid Date auf dem Bildschirm", bad.slice(0, 3).join(" | "));
    const b = expect.warnung ? "" : await banner(page);
    check(!errors.length && !b, name + ": keine Skriptfehler", (errors.join(" | ") + " " + b).trim().slice(0, 400));
    const diag = await page.evaluate(() => { const r = window.__diag; const rows = (r && r.rows) || r || []; return rows.filter((x) => x.status === "fail").map((x) => x.grp + ": " + x.name + " (" + String(x.detail).slice(0, 80) + ")"); }).catch((e) => ["Selbsttest: " + e.message]);
    const rot = expect.warnung ? diag.filter((d) => !/localStorage|Browserspeicher/.test(d)) : diag;
    check(!rot.length, name + ": Selbsttest ohne rote Zeile" + (expect.warnung ? " (außer Speicher)" : ""), rot.join(" | ").slice(0, 400));
    if (expect.extra) await expect.extra(page);
  } catch (e) {
    note("FEHL", name + ": Abbruch", String(e.message || e).split("\n")[0].slice(0, 200));
  }
  await ctx.close();
}

// ---------- Grundzustand: einmal normal lernen ----------
const base = await open();
await tour(base.page);
modiListe = await modiTest(base.page, { check: () => {}, note: () => {}, errors: base.errors, schritte: 4, seed: 5 });
const state = await base.ctx.storageState();
const keys = await base.page.evaluate(() => Object.keys(localStorage));
const srsBeispiel = await base.page.evaluate(() => { try { const m = JSON.parse(localStorage.getItem(STORAGE_KEYS.srs) || "{}"); const k = Object.keys(m); return k.length ? m[k[0]] : null; } catch (_) { return null; } });
await base.ctx.close();
console.log(`Grundzustand: ${keys.length} Speicherschlüssel, ${modiListe.length} Übungsmodi`);
check(keys.length >= 3 && !!srsBeispiel, "Grundzustand mit Lernstand erzeugt", keys.join(", "));

// ---------- Speicher ----------
const WARN = /Speicher.*(voll|gesperrt)|nicht gespeichert|geht beim Schließen verloren/i;
await scenario("Speicher voll", { setup: () => { Storage.prototype.setItem = () => { throw new DOMException("Speicher voll", "QuotaExceededError"); }; } }, { warnung: WARN });
await scenario("Speicher gesperrt", { setup: () => { for (const n of ["localStorage", "sessionStorage"]) Object.defineProperty(window, n, { configurable: true, get() { throw new DOMException("gesperrt", "SecurityError"); } }); } }, { warnung: WARN });

// ---------- kaputte oder fremde Daten in jedem Speicherschlüssel ----------
for (const [lbl, val] of [["beschädigt", "{kaputt"], ["null", "null"], ["Liste", "[]"], ["Zahl", "42"], ["Text", "\"x\""], ["leeres Objekt", "{}"]])
  await scenario("Daten " + lbl, { setup: (a) => { if (sessionStorage.getItem("__rb")) return; sessionStorage.setItem("__rb", "1"); for (const k of a.keys) localStorage.setItem(k, a.val); }, arg: { keys, val } });

// ---------- Uhrzeit ----------
const jetzt = Date.now(), TAG = 864e5;
await scenario("Nach 400 Tagen Pause", { state, time: jetzt + 400 * TAG });
await scenario("Uhr 60 Tage zurückgestellt", { state, time: jetzt - 60 * TAG });
const morgen = new Date(jetzt + TAG);
const mitternacht = new Date(`${morgen.toISOString().slice(0, 10)}T23:59:35+01:00`).getTime();
await scenario("Über Mitternacht lernen", { state, time: mitternacht }, { extra: async (page) => {
  const tag = await page.evaluate(() => new Date().getDate());
  check(tag !== new Date(mitternacht).getDate(), "Über Mitternacht lernen: der neue Tag hat begonnen (Test gültig)");
} });
await scenario("Zeitumstellung (Sommerzeit)", { state, time: new Date("2027-03-28T01:59:30+01:00").getTime() });
await scenario("Andere Zeitzone (New York)", { state, tz: "America/New_York" });

// ---------- sehr großer Lernstand: jede Karte gelernt (einmal alle fällig, einmal keine fällig) ----------
for (const [lbl, faellig] of [["alle fällig", true], ["keine fällig", false]]) {
  await scenario("Jede Karte gelernt, " + lbl, { state }, { extra: async (page) => {
    const n = await page.evaluate(({ rec, faellig }) => {
      const m = {}, nextDue = faellig ? Date.now() - 3 * 864e5 : Date.now() + 30 * 864e5;
      for (const p of combined()) m[makePairId(p)] = { ...(rec || {}), level: 3, nextDue, wrong: 1, act: 4 };
      localStorage.setItem(STORAGE_KEYS.srs, JSON.stringify(m)); return Object.keys(m).length;
    }, { rec: srsBeispiel, faellig });
    await page.reload(); await page.waitForTimeout(900); await page.mouse.click(200, 400); await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ use: vtStorageUse(), limit: VT_STORAGE_LIMIT, plan: ((document.getElementById("vt-plan-bar") || document.body).innerText || "").replace(/\s+/g, " ").slice(0, 120), dcl: Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd) }));
    const pct = Math.round((r.use / r.limit) * 100);
    const want = faellig ? /Heute lernen/i : /ERLEDIGT|geschafft/i;
    check(want.test(r.plan), `Jede Karte gelernt, ${lbl}: App startet mit ${n} Lernstand-Einträgen, Tagesplan stimmt`, r.plan + " · Start bis DOM bereit " + r.dcl + " ms");
    check(pct < 50, `Jede Karte gelernt, ${lbl}: Speicher reicht`, "etwa " + pct + " % belegt");
    const { out, bad } = await tour(page);
    check(!out.length && !bad.length, `Jede Karte gelernt, ${lbl}: Bereiche öffnen ohne Fehlanzeige`, out.concat(bad).join(" | "));
  } });
}

// ---------- langsames Handy: Prozessor 20× gebremst (nur Chromium) ----------
// Früher lief die Prüfung beim Start, bevor der Lernpfad-Teil geladen war: am Menü stand „⛔ 1 Fehler“,
// im geöffneten Selbsttest war alles grün. Hier wird genau das nachgestellt.
const LANGSAM = "Langsames Handy (Prozessor 20× gebremst)";
if (BR === "chromium" && (!NUR || LANGSAM.includes(NUR))) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, timezoneId: "Europe/Berlin", storageState: state });
  await ctx.addInitScript(() => { window.__vtAnsicht = "alle"; }); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
  await ctx.addInitScript(mock);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
    const t0 = Date.now();
    await page.goto(URL_APP, { waitUntil: "load", timeout: 300000 });
    await page.waitForFunction(() => !!window.__diagLast, null, { timeout: 300000, polling: 1000 });
    const start = await page.evaluate(() => ({ rot: window.__diagLast.rows.filter((r) => r.status === "fail").map((r) => r.name + " (" + r.detail + ")"), menu: (document.getElementById("btn-diag") || {}).textContent || "", faellig: (window.__diagLast.rows.find((r) => /^Heute fällig/.test(r.name)) || {}).status }));
    check(!start.rot.length && !/Fehler/.test(start.menu) && start.faellig === "ok", LANGSAM + ": Prüfung beim Start ohne falschen Fehler", (start.rot.join(" | ") || start.menu + " · Heute fällig: " + start.faellig + " · geladen nach " + Math.round((Date.now() - t0) / 1000) + " s").slice(0, 400));
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await page.evaluate(() => openDiagnostics()); await page.waitForTimeout(500);
    const offen = await page.evaluate(() => ({ sum: (document.getElementById("diag-sum") || {}).textContent || "", ver: (document.getElementById("diag-ver") || {}).textContent || "", menu: (document.getElementById("btn-diag") || {}).textContent || "", n: window.__diagLast.counts }));
    const passt = offen.n.fail ? offen.menu.includes(offen.n.fail + " Fehler") : !/Fehler/.test(offen.menu);
    check(passt && offen.n.fail === 0, LANGSAM + ": Anzeige am Menü und geöffneter Selbsttest stimmen überein", offen.menu + " · " + offen.sum.slice(0, 60));
    check(/Version \d+ · Stand \d\d\.\d\d\.\d{4}/.test(offen.ver), LANGSAM + ": Selbsttest zeigt die Version der App", offen.ver);
    check(!errors.length, LANGSAM + ": keine Skriptfehler", errors.join(" | ").slice(0, 300));
  } catch (e) {
    note("FEHL", LANGSAM + ": Abbruch", String(e.message || e).split("\n")[0].slice(0, 200));
  }
  await ctx.close();
}

// ---------- Ergebnis (wie tests/pruefung.mjs: Zusammenfassung und Fehlerliste für die Meldung) ----------
const fails = results.filter((r) => r.status === "FEHL");
console.log(`\nErgebnis: ${results.length - fails.length} OK, ${fails.length} FEHL`);
const escMd = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [`### ${fails.length ? "❌" : "✅"} Robustheit · ${BR}`, "", `${results.length - fails.length} bestanden, ${fails.length} fehlgeschlagen`, "", "| | Prüfung | Details |", "|---|---|---|",
    ...results.map((r) => `| ${r.status === "OK" ? "✅" : "❌"} | ${escMd(r.name)} | ${escMd(r.detail).slice(0, 300)} |`), ""].join("\n");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
}
if (process.env.GITHUB_ACTIONS && fails.length) {
  fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "ergebnis", `robust-${BR}.md`),
    [`### ❌ Robustheit · ${BR} (technisch, kein Lerninhalt)`, "", ...fails.map((f) => `- **${f.name}**${f.detail ? ": " + String(f.detail).replace(/\n/g, " ").slice(0, 3000) : ""}`), ""].join("\n"));
  for (const f of fails) console.log(`::error title=Robustheit ${BR}: ${f.name.replace(/[:,\n]/g, " ")}::${(f.detail || "fehlgeschlagen").replace(/\n/g, " ").slice(0, 300)}`);
}
process.exit(fails.length ? 1 : 0);
