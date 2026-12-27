// Darstellung: alle Bereiche, Übungsmodi und Fenster auf vielen Bildschirmgrößen (klein, quer, Tablet, groß), hell und dunkel,
// mit großer Schrift. Geprüft wird: nichts ragt seitlich heraus, kein Knopftext ist abgeschnitten, kein Knopf ist verdeckt
// oder überlappt, jeder Knopf hat einen Namen und ist groß genug zum Antippen, Text hebt sich genug vom Hintergrund ab.
// Die Zufallsauswahl der App folgt einem festen Startwert (--seed), damit sich ein Fund genau wiederholen lässt.
// Aufruf: node tests/ansicht.mjs [datei.html] [--nur TEXT] [--bilder ORDNER] [--seed 1]
// Rückgabe: 0 = in Ordnung · 1 = Funde · 2 = lief nicht
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bericht } from "./bericht.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : "");
const DATEI = path.resolve(args.find((a) => /\.html$/.test(a)) || path.join(ROOT, "index.html")), NUR = opt("--nur"), BILDER = opt("--bilder"), SEED = Number(opt("--seed") || 1);
const html = fs.readFileSync(DATEI, "utf8");
const server = http.createServer((q, s) => { const p = new URL(q.url, "http://x").pathname; if (p === "/index.html") { s.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); s.end(html); } else { s.writeHead(404); s.end(); } });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_APP = `http://127.0.0.1:${server.address().port}/index.html?direkt`;
const browser = await chromium.launch();

const GROESSEN = [
  { name: "kleines Handy 320×568", w: 320, h: 568, touch: true },
  { name: "Samsung 360×780", w: 360, h: 780, touch: true },
  { name: "Samsung 360×780, hell", w: 360, h: 780, touch: true, hell: true },
  { name: "Samsung 384×832, große Schrift", w: 384, h: 832, touch: true, schrift: 1.3 },
  { name: "Samsung 384×832, sehr große Schrift", w: 384, h: 832, touch: true, schrift: 1.7 },
  { name: "Laptop 1280×720, große Schrift", w: 1280, h: 720, basis: 20 },
  { name: "Handy quer 780×360", w: 780, h: 360, touch: true },
  { name: "Tablet 768×1024", w: 768, h: 1024, touch: true },
  { name: "Laptop 1366×768, hell", w: 1366, h: 768, hell: true },
  { name: "großer Bildschirm 1920×1080", w: 1920, h: 1080 },
].filter((g) => !NUR || g.name.includes(NUR));

function mock() {
  window.confirm = () => true; window.alert = () => {};
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }, configurable: true });
}
// Prüfung der gerade sichtbaren Ansicht (läuft in der Seite). Rückgabe: [Art, Beschreibung]
function pruefe([touch, sehrGross]) {
  const out = [], VW = document.documentElement.clientWidth;
  const text = (e) => (e.innerText || e.value || e.getAttribute("aria-label") || e.placeholder || e.id || e.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
  const wo = (e) => { const p = e.closest("[id]"); return `„${text(e)}“${p ? " in #" + p.id : ""}`; };
  const sichtbar = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.opacity !== "0" && (!e.checkVisibility || e.checkVisibility()); };
  const rollt = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return true; return false; };
  if (document.scrollingElement.scrollWidth > VW + 1) out.push(["seitliches Wischen", `Seite ist ${document.scrollingElement.scrollWidth - VW} Pixel zu breit`]);
  // Fenster, die nach unten rollen, dürfen nicht auch seitlich rollen (nur eigens dafür gebaute Leisten und Tabellen)
  for (const e of document.querySelectorAll("dialog[open], [role=dialog], [role=dialog] > *, #modal")) if (sichtbar(e) && e.scrollWidth > e.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowX)) out.push(["seitliches Wischen", `Fenster ${e.id || e.className || e.tagName} ist ${e.scrollWidth - e.clientWidth} Pixel zu breit`]);
  // oberstes Fenster (falls offen) oder ganze Seite
  const fenster = [...document.querySelectorAll("dialog[open], [role=dialog], #modal")].filter(sichtbar).pop(), wurzel = fenster || document.body;
  const alle = [...wurzel.querySelectorAll("*")].filter((e) => !/^(SCRIPT|STYLE|SVG|PATH|OPTION|BR)$/i.test(e.tagName) && !e.closest("svg"));
  const knoepfe = alle.filter((e) => e.matches("button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]") && sichtbar(e));
  for (const e of alle) {
    const eigen = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!eigen && !knoepfe.includes(e) || !sichtbar(e)) continue;
    const r = e.getBoundingClientRect();
    if ((r.right > VW + 2 || r.left < -2) && !rollt(e) && getComputedStyle(e).position !== "fixed") out.push(["ragt heraus", `${wo(e)} (${Math.round(r.left)}–${Math.round(r.right)} von ${VW})`]);
    const s = getComputedStyle(e);
    if (e.matches("button, a[href], summary, .chip, h1, h2, h3") && s.textOverflow !== "ellipsis" && ((e.scrollWidth > e.clientWidth + 3 && /(hidden|clip)/.test(s.overflowX)) || (e.scrollHeight > e.clientHeight + 4 && /(hidden|clip)/.test(s.overflowY) && e.clientHeight > 0 && s.display !== "inline"))) out.push(["Text abgeschnitten", wo(e)]);
    if (e.matches("button, .chip") && !/(hidden|clip)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + (sehrGross ? 12 : 6) && s.display !== "inline") out.push(["Text läuft aus dem Knopf", `${wo(e)} (${e.scrollWidth} statt ${e.clientWidth})`]);
  }
  for (const e of knoepfe) {
    const name = (e.innerText || "").trim() || e.getAttribute("aria-label") || e.title || e.getAttribute("aria-labelledby") || (e.labels && e.labels.length ? e.labels[0].innerText : "") || e.placeholder || (e.querySelector && e.querySelector("img[alt]") ? "Bild" : "") || (/^(submit|button)$/.test(e.type) && e.value);
    if (!name) out.push(["ohne Namen", `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${e.className ? "." + String(e.className).split(" ")[0] : ""} in ${wo(e.parentElement)}`]);
    const r = e.getBoundingClientRect();
    if (touch && !/^(checkbox|radio|range)$/.test(e.type) && !(e.tagName === "A" && getComputedStyle(e).display === "inline") && (r.height < 24 || r.width < 24)) out.push(["zu klein zum Antippen", `${wo(e)} (${Math.round(r.width)}×${Math.round(r.height)})`]);
  }
  // verdeckt? Jeden Knopf in die Mitte rollen und nachsehen, was dort wirklich liegt
  const x0 = scrollX, y0 = scrollY;
  for (const e of knoepfe) {
    if (e.disabled || getComputedStyle(e).pointerEvents === "none") continue;
    e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { if (getComputedStyle(e).position !== "fixed") out.push(["nicht erreichbar", `${wo(e)} liegt auch nach dem Rollen außerhalb`]); continue; }
    const t = document.elementFromPoint(x, y);
    if (t && t.closest(".vt-bar")) continue; // Hinweisleiste liegt absichtlich über der Kopfzeile, bis man sie wegtippt
    if (t && t !== e && !e.contains(t) && !t.contains(e) && !(e.labels && [...e.labels].some((l) => l.contains(t))) && !(e.closest("label") && e.closest("label").contains(t))) out.push(["verdeckt", `${wo(e)} von ${wo(t)}`]);
  }
  scrollTo(x0, y0);
  // Kontrast nach WCAG: normaler Text 4,5 : 1, großer Text 3 : 1
  const farbe = (c) => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?\)/.exec(c); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
  const misch = (o, u) => [0, 1, 2].map((i) => o[i] * o[3] + u[i] * (1 - o[3])).concat(1);
  const hell = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  for (const e of alle) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent)) || !sichtbar(e) || e.closest(":disabled, [aria-disabled=true]")) continue;
    const s = getComputedStyle(e), vorn = farbe(s.color); if (!vorn) continue;
    const lagen = []; let unklar = false, deck = 1;
    for (let p = e; p; p = p.parentElement) { const q = getComputedStyle(p); deck *= +q.opacity; if (q.backgroundImage !== "none") { unklar = true; break; } const v = getComputedStyle(p, "::before"), vb = v.content !== "none" && v.position === "absolute" && farbe(v.backgroundColor); if (vb && vb[3] > 0) { lagen.push(vb); if (vb[3] === 1) break; } const b = farbe(q.backgroundColor); if (b && b[3] > 0) { lagen.push(b); if (b[3] === 1) break; } }
    if (unklar || deck < 1) continue;
    let hinten = [255, 255, 255, 1]; for (const b of lagen.reverse()) hinten = misch(b, hinten);
    const a = hell(misch(vorn, hinten)), b = hell(hinten), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), px = parseFloat(s.fontSize), gross = px >= 24 || (px >= 18.6 && +s.fontWeight >= 700);
    if (k < (gross ? 3 : 4.5) - 0.05) out.push([k < 3 ? "Text schlecht lesbar" : "Kontrast unter Norm", `${wo(e)} (${k.toFixed(1)} : 1, ${s.color} auf rgb(${hinten.slice(0, 3).map(Math.round).join(",")}))`]);
  }
  return out;
}

// Alle :hover-Regeln gelten für jeden Knopf zugleich (als Klasse nachgebaut): Bleibt die Schrift auch beim Antippen lesbar?
function hoverAn() {
  document.querySelectorAll("#vt-hover-test").forEach((e) => e.remove());
  const css = [], geh = (regeln) => { for (const r of regeln) { if (r.selectorText) { if (r.selectorText.includes(":hover")) css.push(r.cssText.replaceAll(":hover", ".vt-hover-test")); } else if (r.cssRules && (!r.media || matchMedia(r.media.mediaText).matches)) geh(r.cssRules); } };
  for (const s of document.styleSheets) { try { geh(s.cssRules); } catch (_) {} }
  const e = document.createElement("style"); e.id = "vt-hover-test"; e.textContent = css.join("\n") + "\n*{transition:none!important}"; document.head.append(e);
  document.querySelectorAll("button, a, summary, .duo-card, .chip, .btn, .row, .item, .word").forEach((x) => x.classList.add("vt-hover-test"));
}
// Eingeklappte Abschnitte öffnen und danach wieder schließen: Auch was darin steht, muss passen und lesbar sein
function klappen(auf) {
  if (!auf) { document.querySelectorAll("details[data-vt-auf]").forEach((d) => { d.open = false; d.removeAttribute("data-vt-auf"); }); return 0; }
  let n = 0; for (let i = 0; i < 3; i++) for (const d of document.querySelectorAll("details:not([open])")) if (d.getClientRects().length) { d.dataset.vtAuf = "1"; d.open = true; n++; }
  return n;
}
function hoverAus() { document.querySelectorAll(".vt-hover-test").forEach((x) => x.classList.remove("vt-hover-test")); document.querySelectorAll("#vt-hover-test").forEach((e) => e.remove()); }

const funde = new Map(); let ansichten = 0; const fehler = [];
async function groesse(g) {
  const ctx = await browser.newContext({ viewport: { width: g.w, height: g.h }, isMobile: !!g.touch, hasTouch: !!g.touch, reducedMotion: "reduce", colorScheme: g.hell ? "light" : "dark", serviceWorkers: "block" });
  await ctx.addInitScript(() => { window.__vtAnsicht = "alle"; }); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
  await ctx.addInitScript(mock);
  await ctx.addInitScript((seed) => { let s = seed * 2654435761 >>> 0 || 1; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }, SEED);
  await ctx.addInitScript((hell) => { try { localStorage.setItem("vt_theme", hell ? "light" : "dark"); localStorage.setItem("vt_news_seen_v1", "9999"); } catch (_) {} }, !!g.hell);
  // Handy: Schriftgröße des Geräts (vergrößert jede Schrift) · PC: Schriftgröße des Browsers (vergrößert die Grundschrift)
  if (g.schrift || g.basis) await ctx.addInitScript((f) => { const s = () => { const e = document.createElement("style"); e.textContent = f > 5 ? `html{font-size:${f}px!important}` : `html{-webkit-text-size-adjust:${Math.round(100 * f)}%!important;text-size-adjust:${Math.round(100 * f)}%!important}`; document.head.append(e); }; document.head ? s() : addEventListener("DOMContentLoaded", s); }, g.schrift || g.basis);
  const page = await ctx.newPage(); page.on("pageerror", (e) => fehler.push(`${g.name}: ${e.message}`));
  await page.goto(URL_APP); await page.waitForFunction(() => typeof window.vtCourse === "object" && document.querySelector("button.mode-pill"), null, { timeout: 30000 });
  await page.waitForTimeout(900); await page.mouse.click(g.w / 2, g.h / 2); await page.waitForTimeout(1300);
  await page.evaluate(() => { let i = 0; for (const p of ALL.slice(0, 300)) { srsMap[makePairId(p)] = { level: i % 5, errors: i % 7 === 0 ? 2 : 0, wrong: i % 7 === 0 ? 4 : 0, lastWrong: 0, nextDue: Date.now() + (i % 3 - 1) * 86400000, ease: 2.5, act: 1 }; i++; } save.srs(); updateProgress(); updateSmartHero(); });
  const ansicht = async (name, fn, arg, ms = 450) => {
    try { await page.evaluate(fn, arg); } catch (e) { fehler.push(`${g.name} · ${name}: ${e.message.split("\n")[0]}`); return; }
    await page.waitForTimeout(ms);
    const r = await page.evaluate(pruefe, [!!g.touch, g.schrift > 1.5]); ansichten++;
    await page.evaluate(hoverAn); r.push(...(await page.evaluate(pruefe, [false, true])).filter(([art, was]) => /lesbar|Kontrast/.test(art) && !r.some((x) => x[1].split(" (")[0] === was.split(" (")[0])).map(([art, was]) => [art, was.replace(/\)$/, ", beim Antippen)")])); await page.evaluate(hoverAus);
    if (BILDER) { fs.mkdirSync(BILDER, { recursive: true }); await page.screenshot({ path: path.join(BILDER, `${g.w}x${g.h}${g.hell ? "h" : ""}${g.schrift || g.basis ? "s" + (g.schrift || g.basis) : ""}_${name.replace(/[^\wäöüß-]+/gi, "_")}.png`) }); }
    if (await page.evaluate(klappen, true)) { r.push(...(await page.evaluate(pruefe, [!!g.touch, g.schrift > 1.5])).filter(([art, was]) => !r.some((x) => x[0] === art && x[1].split(" (")[0] === was.split(" (")[0])).map(([art, was]) => [art, was + " (aufgeklappt)"])); ansichten++; await page.evaluate(klappen, false); }
    for (const [art, was] of r) { const k = art + " | " + was.replace(/\(.*\)$/, "").trim(); if (!funde.has(k)) funde.set(k, { art, was, ort: name, g: new Set() }); funde.get(k).g.add(g.name); }
  };
  const zuUeben = () => { try { closeModal(); } catch (_) {} try { halt(); } catch (_) {} const n = [...document.querySelectorAll("#app-nav button")].find((x) => x.innerText.trim() === "Üben"); if (n) n.click(); const a = [...document.querySelectorAll("button.mode-cat")].find((x) => x.innerText.trim() === "Alle"); if (a) a.click(); };
  await ansicht("Üben", zuUeben);
  const n = await page.locator("button.mode-pill").count();
  for (let i = 0; i < n; i++) { await page.evaluate(zuUeben); await page.waitForTimeout(150); const name = await page.evaluate((i) => document.querySelectorAll("button.mode-pill")[i].innerText.trim().replace(/\s+/g, " "), i); await ansicht("Modus " + name, (i) => document.querySelectorAll("button.mode-pill")[i].click(), i, 500); }
  // Alle Grammatikregeln untereinander und das Hilfeblatt zum Satzbau (im Modus erscheint sonst nur ein zufälliges Thema)
  await page.evaluate(zuUeben); await ansicht("Alle Grammatikregeln", () => { document.getElementById("stage").innerHTML = GRAMMAR_TOPICS.map((t) => ruleControl(t).replace(' id="grammar-help"', "").replace("<details", "<details open")).join(""); }, null, 200);
  await page.evaluate(zuUeben); await page.evaluate(() => document.querySelector('.mode-pill[data-mode="satzbau"]').click()); await page.waitForTimeout(300); await ansicht("Hilfeblatt Satzteile & Regeln", () => document.getElementById("sb-help").click());
  // Rückmeldung nach einer falschen Antwort (Lösung, Beispielsatz, Melden, Abtippen)
  await page.evaluate(zuUeben); await ansicht("Schreiben: falsche Antwort", () => { [...document.querySelectorAll("button.mode-pill")].find((b) => /Schreiben/.test(b.innerText)).click(); const a = document.getElementById("answer"); a.value = "qqqq"; const b = [...document.querySelectorAll("#stage button")].find((x) => /Prüfen/.test(x.innerText)); if (b) b.click(); }, null, 700);
  await page.evaluate(zuUeben);
  for (const id of ["btn-tools-menu", "btn-stats", "btn-voices", "btn-data", "btn-goal", "btn-news", "btn-rubrics", "btn-diag", "btn-coach", "btn-problem", "btn-report", "btn-reports", "btn-contact", "btn-errdiag", "btn-dict"]) {
    if (!(await page.evaluate((id) => !!document.getElementById(id), id))) continue;
    await page.evaluate(zuUeben); await ansicht("Fenster " + id.replace("btn-", ""), (id) => document.getElementById(id).click(), id, id === "btn-diag" ? 2500 : 500);
  }
  // Gemeldete Karten: Fenster „Karte pausiert“, Liste mit pausierter und geprüfter Karte, Hinweis nach der Prüfung
  if (await page.evaluate(() => typeof vtPauseInfo === "function")) {
    await page.evaluate(zuUeben);
    await ansicht("Karte pausiert", () => { const lang = ALL.slice().sort((x, y) => (y.de + y.en).length - (x.de + x.en).length)[0], eintrag = (p, t) => ({ t: new Date(t).toISOString(), id: makePairId(p), de: p.de, en: p.en, kinds: ["de"], note: "", pause: true }), a = [eintrag(lang, Date.now()), eintrag(ALL[0], Date.now() - 864e5)]; vtSaveReports(a); VT_GEPRUEFT.unshift([a[1].id, new Date().toISOString().slice(0, 16) + "Z", "korrigiert"]); vtPauseInfo(a[0], false); });
    await page.evaluate(zuUeben); await ansicht("Gemeldete Fehler mit pausierter Karte", () => openReportList());
    await page.evaluate(zuUeben); await ansicht("Hinweis: Meldung geprüft", () => vtRepNews());
    await page.evaluate(() => { document.querySelectorAll(".vt-bar").forEach((e) => e.remove()); VT_GEPRUEFT.shift(); vtSaveReports([]); });
  }
  for (const [name, code] of [["Übersicht", "openSchalter()"], ["Kennenlernen", "vtSchRunde(1)"], ["Hören", "vtSchUeben(VT_SCH_FAELLE.slice(0, 4), 'Schritt 2')"], ["Spickzettel", "vtSchZettel()"], ["Verstehen", "vtSchVerstehen()"], ["Verstehen nachfragen", "vtSchVerstehen(); document.querySelector('.sch-sos').click()"], ["Verstehen Lösung", "const l = VT_SCH_SCHWER, o = vtSchHoerWahl; vtSchHoerWahl = () => [{ e: VT_SCH_FAELLE[9], en: l[7][1], de: l[7][2], wort: l[7][3], wde: l[7][4], leicht: l[7][5], leichtDe: l[7][6], antwort: VT_SCH_FAELLE[9] }]; try { vtSchVerstehen(); } finally { vtSchHoerWahl = o; } document.querySelector('#sch-wahl button').click()"], ["Gespräche", "vtSchGespraeche()"], ["Gespräch lesen", "vtSchGWahl(VT_SCH_GESPRAECHE[1])"], ["Gespräch Auswahl", "vtSchFuehren(VT_SCH_GESPRAECHE[9], false)"], ["Gespräch frei", "vtSchFuehren(VT_SCH_GESPRAECHE[9], true); document.querySelector('#sch-lsg button').click()"], ["Nummern", "vtSchHoeren()"], ["Kennenlernen Rettung", "vtSchRunde(0)"], ["Rückblick", "vtSchRueckblick(); document.querySelectorAll('#sch-liste button').forEach((b, i) => { if (i % 3) b.click(); if (i % 3 === 2) b.click(); })"], ["Blitzrunde", "for (const e of VT_SCH) vtSchStand()[e.id] = { b: 2, on: vtSchTag() + 2 }; vtSchBlitz()"], ["Blitzrunde Lösung", "vtSchBlitz(); document.querySelector('#sch-lsg button').click()"], ["Sprechen prüfen", "window.SpeechRecognition = class { start() {} abort() {} }; delete userStats.sprechen; vtSchFuehren(VT_SCH_GESPRAECHE[9], true); document.querySelector('#sch-lsg button').click(); document.querySelector('.sch-mikro button').click()"], ["Wochen-Check", "for (const e of VT_SCH) vtSchStand()[e.id] = { b: 2, on: vtSchTag() + 2 }; userStats.wochenCheck = [4, 6, 7, 9].map((p, i) => ({ t: vtSchTag() - 28 + 7 * i, p })); vtWoche()"], ["Wochen-Check Frage", "vtWocheLauf(false)"], ["Grammatik", "vtSchGrammatik(VT_SCH_GRAM[7])"], ["Grammatik Aufgabe", "vtSchGrUeben(VT_SCH_GRAM[2]); [...document.querySelectorAll('#sch-wahl button')].find((b) => !VT_SCH_GRAM[2].ueb.some((u) => u[1] === b.textContent)).click()"], ["Grammatik gelöst", "vtSchGrUeben(VT_SCH_GRAM[6]); { const t = document.querySelector('#modal-body .big').textContent; [...document.querySelectorAll('#sch-wahl button')].find((b) => b.textContent === VT_SCH_GRAM[6].ueb.find((u) => u[0] === t)[1]).click(); }"], ["Nummern Aufgabe", "vtSchHoeren(); document.querySelector('#sch-nav button').click()"]]) { await page.evaluate(zuUeben); await ansicht("Schalter-Schnellkurs " + name, (c) => { (0, eval)(c); }, code, 500); }
  await page.evaluate(zuUeben); await ansicht("Schalter-Schnellkurs Spickzettel offen", () => { vtSchZettel(); document.querySelectorAll("#sch-f details")[7].open = true; document.querySelectorAll("#sch-f details")[7].scrollIntoView(); });
  await page.evaluate(zuUeben); await page.evaluate(() => vtSchUeben(VT_SCH_FAELLE.slice(0, 4), "Schritt 2")); await ansicht("Schalter-Schnellkurs Antwort", () => { document.querySelector("#sch-wahl button").click(); document.querySelector("#sch-lsg button").click(); });
  await page.evaluate(zuUeben);
  for (const [name, wo] of [["Uni-Start", "uni"], ["Uni-Phrasenbuch", "phrasebook"], ["Lernpfad", "course"], ["Bibliothek", "library"], ["Woche", "week"], ["Üben (Lernpfad)", "practice"], ["Tests", "tests"], ["Statistik (Lernpfad)", "stats"], ["Profil", "profile"], ["Einstufung", "placement"], ["Tutor", "tutor"]]) await ansicht(name, (w) => window.vtCourse.open(w), wo, 600);
  // Einfache Ansicht „Heute“
  await ansicht("Heute", () => vtAnsicht("einfach"));
  // Die Lernbildschirme noch einmal in der einfachen Ansicht: ganzer Bildschirm, Balken oben, Leiste unten
  for (const [name, code] of [["Mein Weg", "openSchalter()"], ["Mein Weg, mehr üben", "openSchalter(); document.getElementById('sch-extra').open = true"], ["Spickzettel", "vtSchZettel()"], ["Verstehen", "vtSchVerstehen()"], ["Verstehen nachfragen", "vtSchVerstehen(); document.querySelector('.sch-sos').click()"], ["Rückblick", "vtSchRueckblick()"], ["Person sagt", "vtSchRunde(3)"], ["Eigener Satz", "vtSchRunde(3); document.querySelector('#sch-nav button').click(); document.querySelector('.sch-hilfe-zu').open = true"], ["Worum geht es", "vtSchUeben(VT_SCH_FAELLE.slice(0, 4), 'Schritt 2')"], ["Antwort", "vtSchUeben(VT_SCH_RETTUNG, 'Schritt 1'); document.querySelector('#sch-lsg button').click()"], ["Gespräch Auswahl", "vtSchFuehren(VT_SCH_GESPRAECHE[9], false)"], ["Gespräch lesen", "vtSchGWahl(VT_SCH_GESPRAECHE[1])"], ["Grammatik", "vtSchGrammatik(VT_SCH_GRAM[0])"], ["Neue Wörter", "vtPlanStart('new')"], ["Satz des Tages", "vtPlanStart('satz')"], ["Satz des Tages bauen", "vtPlanStart('satz'); [...document.querySelectorAll('#vt-in-nav button')].pop().click()"], ["A1-Haus", "openA1Haus()"], ["A1-Sätze bauen", "a1SatzLos(a1SatzAlle().slice().sort((a, b) => b.en.length - a.en.length).slice(0, 3))"], ["A1-Grundlagen hören", "openCoach('a1')"], ["Alles geschafft", "const o = vtHeuteStand; vtHeuteStand = () => o().map((x) => ({ ...x, fertig: true })); try { vtHeute(); } finally { vtHeuteStand = o; }"]]) { await page.evaluate(() => vtHeute()); await ansicht("Einfach: " + name, (c) => (0, eval)("{" + c + "}"), code); }
  // Wiederholen aus Uni-Start und Lernpfad als Schritt des Tages, dazu ein Update-Hinweis über der Startseite
  await page.evaluate(() => vtHeute()); await ansicht("Einfach: Uni-Start wiederholen", () => { vtCourse.open("uni"); vtTagschritt(); vtCourse.uniRepeat(); }, null, 400);
  await page.evaluate(() => vtHeute()); await ansicht("Einfach: Lernkarten wiederholen", () => { vtTagschritt(); vtCourse.trainCards(); }, null, 400);
  await page.evaluate(() => vtHeute()); await ansicht("Einfach: Update-Hinweis", () => vtShowUpdate()); await page.evaluate(() => document.querySelectorAll(".vt-bar").forEach((e) => e.remove()));
  await ansicht("Heute geschafft", () => { userStats.schalterTag = userStats.schalterWdh = dayStamp(); vtHeute(); });
  await ansicht("Heute Übung", () => startSession("unlearned_only", vtNewCandidates(2), "new"));
  await ansicht("Heute Lernpfad", () => window.vtCourse.open("course"), null, 600);
  await page.evaluate(() => vtAnsicht("alle"));
  await page.evaluate(() => window.vtCourse.open("course")); await page.waitForTimeout(400);
  await ansicht("Lektion", () => { const b = [...document.querySelectorAll("button")].find((x) => /LEKTION STARTEN/i.test(x.innerText)); if (b) b.click(); }, null, 700);
  await ctx.close();
}
let code = 0;
try {
  const rest = GROESSEN.slice(); await Promise.all([0, 1, 2].map(async () => { while (rest.length) await groesse(rest.shift()); }));
} catch (e) { console.error("Darstellungstest lief nicht: " + ((e && e.stack) || e)); code = 2; }
await browser.close(); server.close();
const HINWEIS = new Set(["Kontrast unter Norm"]);
const liste = [...funde.values()].sort((a, b) => a.art.localeCompare(b.art, "de"));
const zeilen = liste.map((f) => `${HINWEIS.has(f.art) ? "INFO " : "FEHL "} ${f.art}: ${f.was} · zuerst bei „${f.ort}“ · ${f.g.size === GROESSEN.length ? "alle Größen" : [...f.g].join(", ")}`);
zeilen.push(...[...new Set(fehler)].map((f) => "FEHL  Skriptfehler: " + f));
zeilen.forEach((z) => console.log(z));
const fehl = liste.filter((f) => !HINWEIS.has(f.art)).length + new Set(fehler).size;
const satz = `${ansichten} Ansichten auf ${GROESSEN.length} Größen geprüft, ${fehl} FEHL, ${liste.length + new Set(fehler).size - fehl} Hinweise`;
console.log("\nErgebnis: " + satz);
bericht("Darstellung", zeilen, satz);
process.exit(code || (fehl ? 1 : 0));
