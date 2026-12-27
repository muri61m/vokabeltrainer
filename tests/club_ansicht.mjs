// Darstellung des English Club (gelb/index.html): alle Ansichten, Übungen und Fenster auf acht Bildschirmgrößen, auch mit großer Schrift.
// Gemessen wird wie im VokabelTrainer (tests/ansicht.mjs): nichts ragt heraus, kein Text ist abgeschnitten, kein Knopf ist verdeckt
// oder zu klein zum Antippen, jeder Knopf hat einen Namen, Text hebt sich genug vom Hintergrund ab.
// Aufruf: node tests/club_ansicht.mjs [Teil des Größennamens]
// Rückgabe: 0 = in Ordnung · 1 = Funde
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { bericht } from "./bericht.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), D = path.join(R, "gelb", "index.html"), NUR = process.argv[2] || "";
// dieselbe Messung wie im VokabelTrainer
const q = fs.readFileSync(R + "/tests/ansicht.mjs", "utf8"), a0 = q.indexOf("function pruefe(["), a1 = q.indexOf("// Alle :hover-Regeln"); const pruefe = q.slice(a0, a1); if (a0 < 0 || a1 < a0) throw new Error("Messung in tests/ansicht.mjs nicht gefunden");
// Geprüft und in Ordnung: „Lernstand sichern“ steht nur für Vorleseprogramme da (sichtbar ist das Symbol), die Sticker stecken absichtlich rund um das Tier, die Zahl der Tage steht auf der Flamme
const GEWOLLT = [/^Kontrast unter Norm \| „Lernstand sichern“ in #top/, /^Text läuft aus dem Knopf \| „\p{Extended_Pictographic}[^\p{L}]*“ in #top/u, /^Text schlecht lesbar \| „\d+“$/];
const srv = http.createServer((q, r) => { r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); fs.createReadStream(D).pipe(r); }); await new Promise((r) => srv.listen(0, "127.0.0.1", r)); srv.unref();
const U = `http://127.0.0.1:${srv.address().port}/gelb/index.html`, b = await chromium.launch();
const G = [["320×568", 320, 568, 1, 0], ["360×780", 360, 780, 1, 0], ["384 groß", 384, 832, 1, 1.3], ["384 sehr groß", 384, 832, 1, 1.7], ["quer 780×360", 780, 360, 1, 0], ["Tablet 768", 768, 1024, 1, 0], ["PC 1366", 1366, 768, 0, 0], ["PC 1920", 1920, 1080, 0, 0]].filter((g) => g[0].includes(NUR));
const funde = new Map(), js = []; let n = 0;
const eine = async ([name, w, h, touch, schrift]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch, reducedMotion: "reduce", serviceWorkers: "block" }), p = await c.newPage(); p.on("pageerror", (e) => js.push(name + ": " + e.message));
  await p.addInitScript(() => { let s = 2654435761; Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak(u) { setTimeout(() => u.onend?.(), 3); }, cancel() {}, pause() {}, resume() {}, getVoices: () => [], addEventListener() {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; });
  if (schrift) await p.addInitScript((f) => addEventListener("DOMContentLoaded", () => { const e = document.createElement("style"); e.textContent = `html{-webkit-text-size-adjust:${f * 100}%!important;text-size-adjust:${f * 100}%!important}`; document.head.append(e); }), schrift);
  await p.goto(U); await p.waitForSelector(".bereiche"); await p.evaluate((x) => { window.pruefe = eval("(" + x + ")"); }, pruefe.trim().replace(/;?$/, ""));
  const r = await p.evaluate(async ([touch, sehr]) => {
    const out = []; ansage.auto = false; if (dlg.open) closeSheet(); let z = 0;
    // Lernstand mit vielen Daten
    words.slice(0, 400).forEach((w, i) => { p.cards[w[0]] = { level: 1 + i % 6, due: day() + i % 5 - 2, n: 5, f: i % 7 ? 0 : 3, fav: i % 9 === 0 }; }); p.points = 12345; p.streak = 12; p.last = day(); for (let i = 0; i < 12; i++) p.sammel["a" + (i + 1)] = 1 + i % 3; p.tueten = 3; p.ks = 4; p.kg = 2; p.booster = 3; p.stars = 7; for (let i = 0; i < 6; i++) { p.records[i] = 60 + i * 8; p.gstat[i] = 50 + i * 10; } save();
    const S = { Start: () => home(0), Grammatik: () => home(1), Listen: () => home(2), Buch: buch, Menü: werkzeuge, Ton: tonSeite, Plan: plan, Praxis: praxis, Paket: () => pack(-2), Lautstudio: studio, Hörtest: () => lautStart(), HörtestAntwort: () => { lautStart(); lautAntwort(0); }, Lernstand: () => lernstand(0), Profil: profile, Tiere: tiere, Kurs: kurs, Rang0: () => rank(0), Rang1: () => rank(1), Rang2: () => rank(2), Rang3: () => rank(3), Pokale: pokale, Album: album, Regal: () => sammeln(0), Schulhof: yard, Lernweg: pathway, Wörterbuch: searchPage, Themen: alleThemen, Regel: () => rule(0), Kapitel: () => setup(0), Wörterliste: () => { setup(0); wortListe(); }, Einstellungen: () => settings(true), Schrank: () => closet(), Boutique: () => boutique(0), Mode: () => boutique(1), Truhen: () => truhen(), Schau: () => modenschau(), Neuigkeiten: () => neuSeite(), Sichern: () => syncNow(), Repariert: () => defektMelden() };
    const mess = async (n) => { await new Promise((r) => setTimeout(r, 12)); z++; for (const [art, was] of pruefe([touch, sehr])) out.push([art, was, n]); for (const e of document.querySelectorAll("button")) if (e.checkVisibility() && getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1) out.push(["Text abgeschnitten", `„${e.innerText.trim().slice(0, 40)}“`, n]);
      // eingeklappte Abschnitte aufklappen und noch einmal messen
      const zu = [...document.querySelectorAll("details:not([open])")].filter((d) => d.getClientRects().length); if (zu.length) { zu.forEach((d) => { d.open = true; }); await new Promise((r) => setTimeout(r, 12)); z++; for (const [art, was] of pruefe([touch, sehr])) if (!out.some((x) => x[0] === art && x[1].split(" (")[0] === was.split(" (")[0])) out.push([art, was + " (aufgeklappt)", n]); zu.forEach((d) => { d.open = false; }); } };
    for (const [n, fn] of Object.entries(S)) { if (dlg.open) closeSheet(); try { fn(); await mess(n); } catch (e) { out.push(["Skript", e.message, n]); } } if (dlg.open) closeSheet();
    const arten = [["Karte", 0, 0, 0, 0], ["Auswahl", 1, 0, 0, 0], ["Schreiben", 1, 0, 0, 1], ["Laut", 1, 0, 1, 0], ["Hören", 1, 0, 2, 0], ["Speed", 2, 0, 0, 0], ["Lautschrift", 3, 0, 0, 0], ["Paare", 4, 0, 0, 0], ["Lücke", 6, 0, 0, 0], ["Lücke schreiben", 6, 0, 0, 1]];
    for (const [n, m, r2, k, t] of arten) try { configure(2, m, r2); kind = k; test = t; start("", 4); await mess("Übung " + n); if (m === 0) { ask(true); await mess("Übung Rückseite"); answer(true); } else if (m !== 4 && m !== 2) { if ($("#entry")) { $("#entry").value = "zzz"; typed(); } else { const o = [...document.querySelectorAll(".options button")]; o[round.opts.findIndex((v) => v !== round.answer)].click(); } await mess("Falsch " + n); next(); if (m !== 3) { if ($("#entry")) { $("#entry").value = round.answer; typed(); } else { const o = [...document.querySelectorAll(".options button")]; o[round.opts.indexOf(round.answer)].click(); } await mess("Richtig " + n); } } } catch (e) { out.push(["Skript", e.message, "Übung " + n]); }
    clearInterval(timer); try { configure(2, 1, 0); kind = 0; test = 0; start("", 4); while (title !== "Ergebnis") { answer(true); next(); } await mess("Ergebnis"); } catch (e) { out.push(["Skript", e.message, "Ergebnis"]); }
    try { home(0); configure(2, 1, 0); start("", 4); melden(); await mess("Melden"); closeSheet(); } catch (e) { out.push(["Skript", e.message, "Melden"]); }
    return [z, out];
  }, [!!touch, schrift > 1.5]);
  n += r[0]; for (const [art, was, ort] of r[1]) { const k = art + " | " + was.replace(/\(.*\)$/, "").trim(); if (!funde.has(k)) funde.set(k, { art, was, ort, g: new Set() }); funde.get(k).g.add(name); }
  await c.close();
};
const rest = G.slice(); await Promise.all([0, 1].map(async () => { while (rest.length) await eine(rest.shift()); }));
await b.close();
const L = [...funde].filter(([k]) => !GEWOLLT.some((x) => x.test(k))).map(([, f]) => f).sort((x, y) => x.art.localeCompare(y.art, "de"));
const zeilen = L.map((f) => `FEHL  ${f.art}: ${f.was} · zuerst bei „${f.ort}“ · ${f.g.size === G.length ? "alle Größen" : [...f.g].join(", ")}`).concat([...new Set(js)].map((x) => "FEHL  Skriptfehler: " + x));
zeilen.forEach((z) => console.log(z));
const satz = `${n} Ansichten auf ${G.length} Größen geprüft, ${zeilen.length} FEHL`; console.log("Ergebnis: " + satz); bericht("English Club Darstellung", zeilen, satz); process.exit(zeilen.length ? 1 : 0);
