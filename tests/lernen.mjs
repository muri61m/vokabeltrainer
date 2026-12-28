// Lernverlauf: 60 Lerntage mit gestellter Uhr durchspielen (täglich neu geladen wie im echten Leben), mit Fehlern,
// ausgelassenen Tagen und der Umstellung auf die Sommerzeit. Danach: Sicherung auf ein „neues Gerät“ übertragen,
// Update von älteren Versionen der App, und jede einzelne Karte auf richtige und falsche Antworten prüfen.
// Aufruf: node tests/lernen.mjs [datei.html] [--tage 60] [--ohne-alt]
// Rückgabe: 0 = alles in Ordnung · 1 = Fehler · 2 = lief nicht
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bericht } from "./bericht.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const TAGE = Number(args.includes("--tage") ? args[args.indexOf("--tage") + 1] : 60);
const DATEI = path.resolve(args.find((a, i) => /\.html$/.test(a) && args[i - 1] !== "--tage") || path.join(ROOT, "index.html"));
const NEU = fs.readFileSync(DATEI, "utf8");
let seite = NEU; // was der Server gerade ausliefert (für den Update-Test: erst alt, dann neu)
const server = http.createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  if (p === "/" || p === "/index.html") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); res.end(seite); } else { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_APP = `http://127.0.0.1:${server.address().port}/index.html?direkt`;
const browser = await chromium.launch();
const ergebnisse = [], zeilen = [];
const check = (ok, name, info = "") => { ergebnisse.push(ok); zeilen.push(`${ok ? "OK   " : "FEHL "} ${name}${info ? " – " + info : ""}`); console.log(zeilen.at(-1)); return ok; };
const note = (name, info = "") => { zeilen.push(`INFO  ${name}${info ? " – " + info : ""}`); console.log(zeilen.at(-1)); };

function mock() {
  window.confirm = () => true; window.alert = () => {};
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }, configurable: true });
}
const TZ = "Europe/Berlin";
async function geraet(state) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, timezoneId: TZ, serviceWorkers: "block", acceptDownloads: true, ...(state ? { storageState: state } : {}) });
  await ctx.addInitScript(() => { window.__vtAnsicht = "alle"; }); // volle Ansicht; „Heute“ hat eigene Prüfpunkte
  await ctx.addInitScript(mock);
  const page = await ctx.newPage(), fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  return { ctx, page, fehler };
}
const bereit = (page) => page.waitForFunction(() => typeof vtPlanState === "function" && typeof answerCheck === "function" && typeof window.vtCourse === "object" && document.getElementById("vt-plan-text"), null, { timeout: 30000 });
async function start(g, zeit) {
  if (!g.uhr) { await g.ctx.clock.install({ time: zeit }); g.uhr = true; await g.page.goto(URL_APP); await g.ctx.clock.resume(); }
  else { await g.ctx.clock.setSystemTime(zeit); await g.page.reload(); }
  await bereit(g.page); await g.page.waitForTimeout(250);
}
// Ein Lerntag nach Tagesplan: fällige Wörter eintippen, neue Wörter, Lückensätze. Quote = Anteil richtiger Antworten.
const lerntag = (page, seed, quote) => page.evaluate(({ seed, quote }) => {
  let s = seed >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const jetzt = Date.now(), bad = [], id = makePairId, k0 = userStats.history[dayStamp()] || 0;
  // eigene Zählung, unabhängig vom Tagesplan der App
  const alle = new Map(combined().map((p) => [id(p), p])); // gezählt werden wie in der App nur Wörter des gewählten Niveaus
  const faellig = () => Object.keys(srsMap).filter((x) => srsMap[x].nextDue <= Date.now() && alle.has(x) && byLevel([alle.get(x)]).length).length;
  const davor = faellig(), start = vtPlanState(), soll = faellig(); // zwischen zwei Zählungen kann ein Wort fällig werden (die Uhr läuft)
  if (start.due < davor || start.due > soll) bad.push(`fällig laut App ${start.due}, gezählt ${davor === soll ? soll : davor + " bis " + soll}`);
  const spaet = Object.values(srsMap).reduce((a, r) => Math.max(a, (jetzt - r.nextDue) / 86400000), 0);
  let richtig = 0, falsch = 0, runden = 0; const neu = [], saetze = [];
  const antwort = (p, mode, step, stimmt) => {
    S.mode = mode; S.planStep = step; S.credit = null; S.queue = [p]; S.idx = 0; S.wrong = S.wrong || new Map(); S.rq = null;
    const vor = srsMap[id(p)] ? { ...srsMap[id(p)] } : null;
    if (mode === "write") { // geprüft wird über die echte Antwortprüfung, nicht nur über die Gutschrift
      const ok = isCorrectAnswer(stimmt ? cleanSpeakableText(p.en) : "qqqq", p, "de-en");
      if (ok !== stimmt) bad.push(`„${p.de}“: Antwort ${stimmt ? "richtig, aber abgelehnt" : "falsch, aber angenommen"}`);
    }
    if (stimmt) { success(p, 10); richtig++; } else { mistake(p); falsch++; }
    const r = srsMap[id(p)];
    if (!r || !Number.isFinite(r.nextDue) || !Number.isFinite(r.ease) || !Number.isInteger(r.level) || r.level < 0 || r.level > 6 || r.ease < 1.3 || r.ease > 3) bad.push(`„${p.de}“: Lernstand ungültig ${JSON.stringify(r)}`);
    else if (stimmt && r.nextDue <= Date.now()) bad.push(`„${p.de}“: nach richtiger Antwort sofort wieder fällig`);
    else if (stimmt && vor && r.level < vor.level) bad.push(`„${p.de}“: Stufe fällt nach richtiger Antwort`);
    else if (!stimmt && vor && r.level > vor.level) bad.push(`„${p.de}“: Stufe steigt nach falscher Antwort`);
  };
  for (;;) {
    const st = vtPlanState();
    if (st.step === "done" || ++runden > 400) break;
    if (st.step === "due") { const p = st.dueLeft[0], ok = rnd() < quote; antwort(p, "write", "due", ok); if (!ok) antwort(p, "write", "due", true); }
    else if (st.step === "new") { const p = vtNewCandidates(1)[0]; if (srsMap[id(p)]) bad.push(`„${p.de}“ als neu angeboten, obwohl schon begonnen`); neu.push([id(p), A1_TEXT.has(id(p)) ? "A1" : A2_TEXT.has(id(p)) ? "A2" : p.level]); /* erst die A1-, dann die A2-Grundlagen, egal auf welchem Niveau ein Wort im Wortschatz steht (orange) */ const ok = rnd() < quote; antwort(p, "write", "new", ok); if (!ok) antwort(p, "write", "new", true); }
    else if (st.step === "satz") { const p = a1SatzHeute(); if (srsMap[id(p)]) bad.push(`Satz „${p.en}“ als neu angeboten, obwohl schon begonnen`); vtPlan().satz = true; antwort(p, "builder", "satz", true); saetze.push(id(p)); }
    else if (st.step === "sent") { for (const p of vtSentCandidates()) antwort(p, "sentence", "sent", true); vtPlan().sent = true; save.stats(); }
  }
  if (saetze.length > 1) bad.push(`${saetze.length} ganze Sätze an einem Tag`);
  if (runden > 400) bad.push("Tagesplan wird nicht fertig");
  const zaehl = (userStats.history[dayStamp()] || 0) - k0;
  if (zaehl !== richtig) bad.push(`Tageszähler ${zaehl}, richtige Antworten ${richtig}`);
  updateProgress(); updateSmartHero();
  const sicht = document.body.innerText.match(/\bNaN\b|\bundefined\b|Invalid Date/); if (sicht) bad.push("Anzeige: " + sicht[0]);
  return { tag: dayStamp(), limit: vtNewLimit(), faellig: soll, spaet, neu, richtig, falsch, streak: currentStreak(), begonnen: Object.keys(srsMap).length, sicher: Object.values(srsMap).filter(vtSureRec).length, bad };
}, { seed, quote });
const stand = (page) => page.evaluate(() => ({ srs: JSON.stringify(Object.entries(srsMap).sort()), fav: JSON.stringify([...favoriteIds].sort()), notes: JSON.stringify(Object.entries(userNotes).sort()), custom: JSON.stringify(customPairs), xp: userStats.xpTotal, history: JSON.stringify(userStats.history), streak: userStats.streakDays, academy: (() => { const a = JSON.parse(localStorage.getItem("academy.v1") || "null"); return a ? JSON.stringify([a.done, a.cards, a.saved, a.events, a.badges]) : ""; })() }));
const gleich = (a, b, felder = Object.keys(a)) => felder.filter((k) => a[k] !== b[k]);

let code = 0;
try {
  // ---------- 1. Lernen über Wochen ----------
  const START = [2027, 1, 15], AUS = new Set([20, 34, 35, 36, 37]); // ausgelassen: ein Tag (Serien-Joker), dann vier Tage (Serie beginnt neu)
  const zeitAm = (t, h = 8) => { // Ortszeit Berlin, auch über die Zeitumstellung (28.03.2027) hinweg
    const u = Date.UTC(START[0], START[1], START[2] + t, h), v = new Date(u).toLocaleString("sv-SE", { timeZone: TZ, hour: "2-digit", hour12: false });
    return new Date(u - (Number(v.slice(0, 2)) - h) * 3600000);
  };
  const g = await geraet(), tage = [];
  for (let t = 0; t < TAGE; t++) {
    if (AUS.has(t)) continue;
    await start(g, zeitAm(t, 7 + (t % 5) * 3)); // verschiedene Uhrzeiten: 7, 10, 13, 16, 19 Uhr
    const r = await lerntag(g.page, 1000 + t, 0.85); r.t = t; tage.push(r);
    if (t === 9) await g.page.evaluate(() => { userStats.newPerDay = 15; save.stats(); }); // Einstellung „neue Wörter pro Tag“ ändern
    if (t === 3) await g.page.evaluate(() => { const ids = Object.keys(srsMap); favoriteIds.add(ids[0]); favoriteIds.add(ids[5]); save.fav(); userNotes[ids[2]] = "Eselsbrücke: Übung & „Test“ <b>"; save.notes(); customPairs.push({ de: "der Prüfwagen", en: "test wagon", rubric: "custom", level: "A1" }); save.custom(); });
  }
  const fehlt = tage.flatMap((d) => d.bad.map((b) => `${d.tag}: ${b}`));
  check(!fehlt.length, `${tage.length} Lerntage durchgespielt: jede Antwort richtig bewertet, gezählt und gespeichert`, fehlt.length ? fehlt.slice(0, 5).join(" | ") : `${tage.reduce((a, d) => a + d.richtig + d.falsch, 0)} Antworten, ${tage.at(-1).begonnen} Wörter begonnen, ${tage.at(-1).sicher} sicher`);
  check(!g.fehler.length, "Kein Skriptfehler über die ganze Zeit", g.fehler.slice(0, 3).join(" | "));
  check(new Set(tage.map((d) => d.tag)).size === tage.length, "Jeder Lerntag hat ein eigenes Datum (auch bei der Zeitumstellung)");
  const neuTage = tage.filter((d) => d.neu.length !== d.limit && d.faellig <= 100);
  check(!neuTage.length && tage.some((d) => d.limit === 15), "Jeden Tag genau so viele neue Wörter wie eingestellt", neuTage.length ? neuTage.slice(0, 4).map((d) => `${d.tag}: ${d.neu.length} statt ${d.limit}`).join(", ") : [...new Set(tage.map((d) => d.limit))].join(", dann ") + " pro Tag");
  const alleNeu = tage.flatMap((d) => d.neu), stufen = alleNeu.map((x) => ["A1", "A2", "B1", "B2", "C1", "C2"].indexOf(x[1]));
  check(new Set(alleNeu.map((x) => x[0])).size === alleNeu.length, "Kein Wort zweimal als „neu“ gezeigt", alleNeu.length + " neue Wörter");
  check(stufen.every((s, i) => i === 0 || s >= stufen[i - 1]), "Neue Wörter vom Leichten zum Schweren", [...new Set(alleNeu.map((x) => x[1]))].join(" → "));
  const luecke = (i) => (i ? tage[i].t - tage[i - 1].t : 1), zuSpaet = tage.filter((d, i) => d.spaet > luecke(i) + 0.6);
  check(!zuSpaet.length, "Kein fälliges Wort bleibt liegen", zuSpaet.slice(0, 3).map((d) => `${d.tag}: ${d.spaet.toFixed(1)} Tage zu spät`).join(", "));
  const ruhig = tage.filter((d, i) => luecke(i) === 1 && !(i > 1 && luecke(i - 1) > 2)), max = ruhig.reduce((a, d) => Math.max(a, d.faellig / d.limit), 0), pause = tage.filter((d, i) => luecke(i) > 2).map((d) => d.faellig);
  const schnitt = Math.round(tage.slice(-14).reduce((a, d) => a + d.faellig, 0) / Math.min(14, tage.length));
  check(max <= 10, "Die Menge pro Tag bleibt machbar (höchstens das Zehnfache der neuen Wörter)", `höchstens das ${max.toFixed(1)}-Fache, zuletzt im Schnitt ${schnitt} fällige Wörter am Tag${pause.length ? `, nach vier Tagen Pause ${pause.join(", ")}` : ""}`);
  // Serie: 21 Tage + Joker nach einem Aussetzer, nach vier Aussetzern neu ab 1
  const am = (t) => tage.find((d) => d.t === t), s19 = am(19), s21 = am(21), s38 = am(38);
  if (s19 && s21) check(s19.streak === 20 && s21.streak === 21, "Lernserie: Ein ausgelassener Tag wird mit dem Joker gerettet", `${s19.streak} → ${s21.streak}`);
  if (s38) check(s38.streak === 1, "Lernserie: Nach vier ausgelassenen Tagen beginnt sie neu", String(s38.streak));
  if (TAGE >= 40) check(tage.at(-1).sicher > 100, "Wörter werden mit der Zeit sicher", `${tage.at(-1).sicher} von ${tage.at(-1).begonnen}`);

  // Auch der Lernpfad soll Daten haben: Übungen dort werden mitgezählt (window.vtCourse.track)
  const pfad = await g.page.evaluate(() => { const a = JSON.parse(localStorage.getItem("academy.v1") || "null"); return a ? { ereignisse: a.events.length, karten: Object.keys(a.cards).length, erledigt: Object.keys(a.done).length } : null; });
  check(pfad && pfad.ereignisse > 0, "Der Lernpfad zählt die Übungen mit", pfad ? JSON.stringify(pfad) : "keine Daten");

  // ---------- 2. Sicherung auf ein neues Gerät ----------
  const vorher = await stand(g.page), text = await g.page.evaluate(() => backupData()), sync = await g.page.evaluate(() => makeSyncCode());
  const letzter = zeitAm(TAGE, 8);
  for (const [name, inhalt] of [["Datei", text], ["Sync-Code", sync]]) {
    const n = await geraet(); await start(n, letzter);
    const leer = await stand(n.page);
    await n.page.evaluate((x) => restoreBackup(x), inhalt); await n.page.reload(); await bereit(n.page);
    const d = gleich(vorher, await stand(n.page), ["srs", "fav", "notes", "custom", "xp", "history", "streak"]);
    check(!d.length && leer.srs === "[]", `Sicherung (${name}): Neues Gerät hat genau denselben Lernstand`, d.length ? "abweichend: " + d.join(", ") : `${Math.round(inhalt.length / 1024)} KB`);
    // beschädigte Sicherung darf nichts verändern
    const kaputt = await n.page.evaluate((x) => { const vor = JSON.stringify(srsMap); let geworfen = 0; for (const t of [x.slice(0, Math.floor(x.length / 2)), "", "Hallo", "{}", '{"app":"vokabeltrainer"}', "VTPRO1:%%%"]) { try { restoreBackup(t); } catch (_) { geworfen++; } } return { geworfen, gleich: JSON.stringify(srsMap) === vor }; }, inhalt);
    check(kaputt.geworfen === 6 && kaputt.gleich, `Sicherung (${name}): Beschädigter Text wird abgelehnt, der Lernstand bleibt`);
    await n.ctx.close();
  }
  // Gesamtsicherung aus dem Lernpfad-Profil (Datei speichern und auf dem neuen Gerät laden)
  await g.page.evaluate(() => window.vtCourse.open("profile")); await g.page.waitForTimeout(600);
  const knopf = g.page.locator("button", { hasText: "Datei exportieren" }).first();
  if (await knopf.count()) {
    const [dl] = await Promise.all([g.page.waitForEvent("download", { timeout: 15000 }), knopf.evaluate((b) => b.click())]);
    const f = await dl.path(), n = await geraet(); await start(n, letzter);
    await n.page.evaluate(() => window.vtCourse.open("profile")); await n.page.waitForTimeout(600);
    await n.page.locator("#load").setInputFiles({ name: "sicherung.json", mimeType: "application/json", buffer: fs.readFileSync(f) });
    await n.page.waitForTimeout(2500); await bereit(n.page);
    const d = gleich(vorher, await stand(n.page));
    check(!d.length, "Gesamtsicherung (Profil): Export und Import übertragen alles, auch den Lernpfad", d.length ? "abweichend: " + d.join(", ") : `${Math.round(fs.statSync(f).size / 1024)} KB`);
    await n.ctx.close();
  } else check(false, "Gesamtsicherung (Profil): Knopf „Datei exportieren“ gefunden");
  await g.ctx.close();

  // ---------- 3. Update von älteren Versionen ----------
  let alte = [];
  if (!args.includes("--ohne-alt")) {
    try {
      const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
      const log = git("log", "--format=%h %cs", "--", "index.html").trim().split("\n").filter(Boolean);
      const lies = (z) => { const [h, d] = z.split(" "); return [h, d, git("show", h + ":index.html")]; };
      const zuletzt = log.slice(0, 3).map(lies).find((x) => x[2] !== NEU); // die Version, die Nutzer gerade haben
      alte = [lies(log.at(-1)), lies(log[Math.floor(log.length / 2)]), zuletzt].filter((x, i, a) => x && a.findIndex((y) => y && y[0] === x[0]) === i);
    } catch (_) { alte = []; }
    if (!alte.length) note("Update von älteren Versionen", "kein Git-Verlauf vorhanden, übersprungen");
  }
  for (const [h, d, html] of alte) {
    seite = html;
    const a = await geraet(); let vor;
    for (let t = 0; t < 4; t++) { await start(a, zeitAm(t, 8 + t)); /* jeden Tag eine Stunde später: sonst wird ein Wort genau beim Zählen fällig */ const r = await lerntag(a.page, 77 + t, 0.85).catch((e) => ({ bad: [e.message.split("\n")[0]] })); if (r.bad.length) note(`alte Version ${h}`, r.bad[0]); }
    // Auch Wörter, die später umbenannt wurden, bekommen einen Lernstand
    vor = await a.page.evaluate(() => { let i = 0; for (const p of ALL) { if (i % 9 === 0) srsMap[makePairId(p)] = srsMap[makePairId(p)] || { level: 1 + (i % 5), errors: 0, nextDue: Date.now() + (1 + i % 30) * 86400000, ease: 2.5, act: 1, wrong: 0, lastWrong: 0 }; i++; } save.srs(); const id = makePairId(ALL[0]); favoriteIds.add(id); save.fav(); return { srs: { ...srsMap }, fav: [...favoriteIds], xp: userStats.xpTotal, streak: userStats.streakDays }; });
    seite = NEU; a.fehler.length = 0;
    await start(a, zeitAm(4, 13));
    const r = await a.page.evaluate((vor) => {
      const idx = new Set(ALL.map(makePairId)), ziel = (k) => { let n = 0; while (!srsMap[k] && DB.renamed[k] && n++ < 5) k = DB.renamed[k]; return k; };
      const weg = [], anders = [], ohneKarte = [];
      for (const [k, v] of Object.entries(vor.srs)) { const z = ziel(k); if (!srsMap[z]) weg.push(k); else { if (z === k && (srsMap[z].level !== v.level || srsMap[z].nextDue !== v.nextDue)) anders.push(k); if (!idx.has(z)) ohneKarte.push(k); } }
      return { n: Object.keys(vor.srs).length, weg, anders, ohneKarte, fav: vor.fav.every((k) => favoriteIds.has(ziel(k))), xp: userStats.xpTotal === vor.xp, streak: userStats.streakDays === vor.streak, umbenannt: Object.keys(vor.srs).filter((k) => ziel(k) !== k).length };
    }, vor);
    check(!r.weg.length && !r.anders.length && !r.ohneKarte.length && r.fav && r.xp && r.streak, `Update von Version ${h} (${d}): Lernstand vollständig übernommen`, r.weg.length + r.anders.length + r.ohneKarte.length ? `verloren ${r.weg.length}, verändert ${r.anders.length}, ohne Karte ${r.ohneKarte.length}: ${[...r.weg, ...r.anders, ...r.ohneKarte].slice(0, 3).join("; ")}` : `${r.n} Wörter, davon ${r.umbenannt} umbenannt`);
    const w = await lerntag(a.page, 5, 0.85);
    check(!w.bad.length && !a.fehler.length, `Update von Version ${h}: Weiterlernen klappt`, [...w.bad, ...a.fehler].slice(0, 2).join(" | "));
    await a.ctx.close();
  }
  seite = NEU;

  // ---------- 4. Jede Karte: richtige und falsche Antworten ----------
  const k = await geraet(); await start(k, zeitAm(0));
  const karten = await k.page.evaluate(async () => {
    const out = { n: 0, richtig: [], falsch: [], wahl: [], nWahl: 0 }, ohne = (s) => cleanSpeakableText(s);
    userStats.beginnerMode = false;
    const formen = (s) => [s, "  " + s + " ", s.toUpperCase(), s.toLowerCase(), s.replace(/'/g, "’"), s.replace(/[.!?]$/, ""), s + "."];
    for (let i = 0; i < ALL.length; i++) {
      const p = ALL[i];
      for (const dir of ["de-en", "en-de"]) {
        const a = ohne(sides(p, dir).a);
        for (const f of formen(a)) { out.n++; if (answerCheck(f, p, dir, false) !== 1) { out.richtig.push(`${p.de} – ${p.en} (${dir}): „${f}“`); break; } }
        for (const f of ["qqqq", "", "?", a.includes("/") ? "qq / qqqq" : a + " qqqq"]) { out.n++; if (answerCheck(f, p, dir, false)) out.falsch.push(`${p.de} – ${p.en} (${dir}): „${f}“`); }
      }
      if (i % 2 === 0) for (const key of ["de", "en"]) { // Auswahlfrage: vier verschiedene Antworten, genau eine richtig
        const c = choices(p, key), dir = key === "en" ? "de-en" : "en-de", t = c.map((x) => ohne(x[key]).toLowerCase()); out.nWahl++;
        const r = c.filter((x) => answerCheck(x[key], p, dir, false)).length;
        if (c.length !== 4 || new Set(t).size !== 4 || r !== 1 || !c.includes(p)) out.wahl.push(`${p.de} – ${p.en} (${key}): ${t.join(" / ")}`);
      }
      if (i % 400 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  });
  check(!karten.richtig.length, "Jede Karte nimmt ihre richtige Antwort an (Groß/klein, Leerzeichen, Apostroph, Punkt)", karten.richtig.length ? karten.richtig.length + ": " + karten.richtig.slice(0, 4).join(" | ") : karten.n.toLocaleString("de-DE") + " Eingaben");
  check(!karten.falsch.length, "Keine Karte nimmt Unsinn oder leere Eingaben an", karten.falsch.length ? karten.falsch.length + ": " + karten.falsch.slice(0, 4).join(" | ") : "");
  check(!karten.wahl.length, "Auswahlfragen: vier verschiedene Antworten, genau eine richtig", karten.wahl.length ? karten.wahl.length + ": " + karten.wahl.slice(0, 3).join(" | ") : karten.nWahl.toLocaleString("de-DE") + " Fragen");
  check(!k.fehler.length, "Kein Skriptfehler bei der Kartenprüfung", k.fehler.slice(0, 2).join(" | "));
} catch (e) { console.error("Lernverlauf-Test lief nicht: " + ((e && e.stack) || e)); code = 2; }
await browser.close(); server.close();
const fehl = ergebnisse.filter((x) => !x).length;
console.log(`\nErgebnis: ${ergebnisse.length - fehl} OK, ${fehl} FEHL`);
bericht("Lernverlauf", zeilen, `${ergebnisse.length - fehl} OK, ${fehl} FEHL${code ? ", lief nicht bis zum Ende" : ""}`);
process.exit(code || (fehl ? 1 : 0));
