// Lernstand sicher? Teil 1: English Club (gelb/index.html) mit beschädigten Daten, falscher Uhr, vollem und gesperrtem Speicher. Erwartet wird: Die App
// startet, alle Ansichten und Übungen laufen ohne Skriptfehler, kein „NaN“ oder „undefined“ ist zu sehen, alles Lesbare bleibt erhalten, vom beschädigten
// Stand liegt eine Kopie im Browser und die App sagt es. Ein heiler Lernstand wird nie verändert.
// Teil 2: beide Apps in zwei Fenstern zugleich. Kein Fenster darf den Lernstand des anderen überschreiben.
// Aufruf: node tests/club_robust.mjs [Teil des Fallnamens]
// Rückgabe: 0 = in Ordnung · 1 = Fehler
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { bericht } from "./bericht.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"), R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), nur = process.argv[2] || "";
const srv = http.createServer((q, r) => { let f = path.join(R, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (f.endsWith(path.sep)) f += "index.html"; if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, "127.0.0.1", r)); srv.unref();
const BASIS = `http://127.0.0.1:${srv.address().port}/`, U = BASIS + "gelb/index.html", b = await chromium.launch(), zeilen = [];
const pruef = (ok, name, mehr = "") => { const z = (ok ? "OK    " : "FEHL  ") + name + (mehr ? " – " + mehr : ""); zeilen.push(z); console.log(z); };
const src = fs.readFileSync(path.join(R, "gelb", "index.html"), "utf8"), K = Object.fromEntries([...src.matchAll(/[ ,]((?:|listen|melde|stimm|neu|ton)[kK]ey)='([\w]+)'/g)].map((m) => [m[1], m[2]]));
if (!["key", "listenKey", "meldeKey", "stimmKey", "neuKey", "tonKey"].every((k) => /^englishclub/.test(K[k] || ""))) throw new Error("Speicherplätze nicht gefunden: " + JSON.stringify(K));
const J = JSON.stringify, gut = { points: 40, cards: { dog: { level: 3, due: 20000 } }, best: {}, streak: 2, stars: 1 };
const prof = (p) => ({ [K.key]: J({ id: 1, at: 1, users: { 1: p } }) });
const faelle = {
  "leer": {}, "kein JSON": { [K.key]: "{kaputt" }, "null": { [K.key]: "null" }, "Zahl": { [K.key]: "5" }, "Liste statt Profile": { [K.key]: J({ id: 1, users: [] }) }, "Profile leer": { [K.key]: J({ id: 1, users: {} }) },
  "Profil ist null": prof(null), "Profil ist Text": prof("x"), "Profil ist Zahl": prof(5), "Profil ist Liste": prof([]), "Profil ist leer": prof({}), "Profilnummer Text": { [K.key]: J({ id: "abc", users: { 1: gut } }) }, "Profilnummer zu groß": { [K.key]: J({ id: 999, users: { 1: gut } }) }, "Profilnummer fehlt": { [K.key]: J({ users: { 1: gut } }) }, "Profilnummer negativ": { [K.key]: J({ id: -3, users: { 1: gut } }) },
  "Karten null": prof({ ...gut, cards: null }), "Karten Liste": prof({ ...gut, cards: [] }), "Karte null": prof({ ...gut, cards: { dog: null } }), "Karte Text": prof({ ...gut, cards: { dog: "x", cat: 3 } }), "Kartenstufe 99": prof({ ...gut, cards: { dog: { level: 99, due: "x" } } }), "Kartenstufe fehlt": prof({ ...gut, cards: { dog: {} } }),
  "Punkte Text": prof({ ...gut, points: "viele" }), "Punkte null": prof({ ...gut, points: null }), "Punkte fehlen": prof({ cards: {} }), "Punkte negativ": prof({ ...gut, points: -50 }), "Stufe 9": prof({ ...gut, lv: 9 }), "Stufe Text": prof({ ...gut, lv: "B1" }),
  "Felder falscher Art": prof({ ...gut, medals: [], weekly: 3, records: "x", gstat: [], results: 5, criteria: "a", drafts: 1, abz: "z", sammel: 7, gf: "g", arten: 3, sticker: 5, pack: "p", duelle: "d", bilanz: "b", kauf: 4, siegel: 2, log: 5 }),
  "Felder null": prof(Object.fromEntries(["medals", "weekly", "records", "gstat", "results", "criteria", "drafts", "abz", "sammel", "tueten", "gf", "arten", "sticker", "extra", "wunsch", "grund", "rahmen", "pack", "duelle", "bilanz", "log", "hat", "best", "streak", "stars", "date"].map((x) => [x, null]).concat([["points", 4], ["cards", {}]]))),
  "Aussehen zu groß": prof({ ...gut, grund: 99, rahmen: 99, wunsch: 99, hat: "<img src=x onerror=window.boese=1>", sticker: ["<b>x</b>", 5, null] }), "Truhe kaputt": prof({ ...gut, truhe: { s: 9, t: "x" }, schau: 5, stimme: "x", booster: -4, ks: "k", kg: null }), "Duell kaputt": prof({ ...gut, duelle: [null, { von: 99, w: ["gibtsnicht"] }, 5] }), "Grammatikfehler kaputt": prof({ ...gut, gf: { "0:zz": 5, "999:1": [0, 0], "3:1": null } }),
  "Listen kein JSON": { [K.listenKey]: "[[" }, "Listen Text": { [K.listenKey]: J("x") }, "Listen Müll": { [K.listenKey]: J([null, 5, { n: "A" }, { n: "<b>", b: 4 }]) }, "Meldungen Müll": { [K.meldeKey]: J([null, 5, { t: "x" }, { wort: 5 }]) }, "Stimme Müll": { [K.stimmKey]: J({ tempo: "zz", name: 5, auto: "x" }) }, "Neu Müll": { [K.neuKey]: "abc" }, "Neu Zukunft": { [K.neuKey]: "999" }, "Ton Müll": { [K.tonKey]: "?" },
  "Uhr zurück": { zeit: "2020-01-01T12:00:00", ...prof({ ...gut, date: 20800, last: 20800, until: 4e12 }) }, "Uhr weit vor": { zeit: "2062-01-01T12:00:00", ...prof({ ...gut, date: 20800, last: 20800 }) },
  "Sommerzeit": { zeit: "2027-03-28T01:59:30", ...prof(gut) }, "Jahreswechsel": { zeit: "2026-12-31T23:59:30", ...prof(gut) },
  "Speicher gesperrt": { sperre: 1 }, "Speicher voll": { voll: 1 }, "Speicher voll und beschädigt": { voll: 1, [K.key]: "{" },
};
// Fälle, in denen die App „Lernstand repariert“ melden und eine Kopie anlegen muss
const DEFEKT = /^(?:kein JSON|null|Zahl|Liste statt Profile|Profil ist (?:Text|Zahl|Liste)|Karten Liste|Karte (?:null|Text)|Kartenstufe|Punkte (?:Text|negativ)|Stufe|Felder falscher Art|Aussehen|Truhe|Duell|Grammatikfehler)/;
const einer = async ([name, f]) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Europe/Berlin", serviceWorkers: "block", reducedMotion: "reduce" }), p = await c.newPage(), js = []; p.on("pageerror", (e) => js.push(e.message.slice(0, 120)));
  if (f.zeit) await p.clock.install({ time: new Date(f.zeit) });
  await p.addInitScript(({ f }) => {
    window.confirm = () => true; window.alert = () => {}; Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak(u) { setTimeout(() => u.onend?.(), 3); }, cancel() {}, pause() {}, resume() {}, getVoices: () => [], addEventListener() {} } }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    if (f.sperre) Object.defineProperty(window, "localStorage", { get() { throw new DOMException("gesperrt", "SecurityError"); } });
    else if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries(f)) if (!/^(zeit|sperre|voll)$/.test(k)) localStorage.setItem(k, v); }
    if (f.voll) Storage.prototype.setItem = () => { throw new DOMException("voll", "QuotaExceededError"); };
  }, { f });
  await p.goto(U); await p.waitForTimeout(f.zeit ? 200 : 350);
  const meldung = await p.evaluate(({ k }) => { try { return [!!document.querySelector("dialog[open]") && /Lernstand repariert/.test(dlg.innerText), localStorage.getItem(k + "_defekt"), /konnte nicht gespeichert werden/.test(dlg.innerText)]; } catch { return [false, null]; } }, { k: K.key });
  const out = await Promise.race([p.evaluate(async () => {
    const funde = [], ruhe = () => new Promise((r) => setTimeout(r, 4)); try { ansage.auto = false; if (dlg.open) closeSheet(); } catch (e) { return ["START: " + e.message]; }
    const kaputt = async (n) => { await ruhe(); const t = dlg.open ? dlg : main, x = t.innerText; if (x.trim().length < 15) funde.push(n + ": leer"); const m = x.replace("das Wort „love“ null.", "") /* richtiger Lernsatz: null = zero */.match(/.{0,25}(undefined|\bNaN\b|Invalid Date|\[object|UNDEFINED|INVALID DATE|\[OBJECT|\bNULL\b|\bnull\b).{0,25}/); if (m) funde.push(n + ": " + m[0].replace(/\s+/g, " ")); };
    const S = { Start: () => home(0), Grammatik: () => home(1), Listen: () => home(2), Buch: buch, Menü: werkzeuge, Ton: tonSeite, Plan: plan, Praxis: praxis, Paket: () => pack(-2), Laut: studio, Lernstand: () => lernstand(0), Profil: profile, Tiere: tiere, Kurs: kurs, Rang0: () => rank(0), Rang1: () => rank(1), Rang2: () => rank(2), Rang3: () => rank(3), Pokale: pokale, Album: album, Regal: () => sammeln(29), Schulhof: yard, Lernweg: pathway, Wörterbuch: searchPage, Themen: alleThemen, Regel: () => rule(0), Kapitel: () => setup(0), Schrank: () => closet(), Boutique: () => boutique(0), Mode: () => boutique(1), Truhen: () => truhen(), Schau: () => modenschau(), Neu: () => neuSeite(), Fehlerliste: () => meldeSeite?.() };
    for (const [n, fn] of Object.entries(S)) { if (dlg.open) closeSheet(); try { fn(); await kaputt(n); } catch (e) { if (!/meldeSeite/.test(e.message)) funde.push(n + ": " + e.message); } } if (dlg.open) closeSheet();
    for (const [m, r2, k, t] of [[0, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 1], [2, 0, 0, 0], [3, 0, 0, 0], [4, 0, 0, 0], [6, 0, 0, 0]]) try { configure(2, m, r2); kind = k; test = t; start("", 4); await kaputt("Übung " + m); if (m === 0) { ask(true); answer(true); } else if (m !== 4 && m !== 2) { if ($("#entry")) { $("#entry").value = round.answer; typed(); } else document.querySelector(".options button").click(); await kaputt("Antwort " + m); next(); } } catch (e) { funde.push("Übung " + m + ": " + e.message); }
    clearInterval(timer); try { home(0); save(); } catch (e) { funde.push("Speichern: " + e.message); }
    funde.push("#" + (typeof saved !== "undefined" ? saved : "") + "|" + p.points + "|" + db.id + (window.boese ? "|BÖSE" : "")); return funde;
  }).catch((e) => ["ABBRUCH: " + e.message.split("\n")[0]]), new Promise((r) => setTimeout(() => r(["HÄNGT"]), 40000))]);
  const stand = out.filter((x) => x[0] === "#").join(), f2 = out.filter((x) => x[0] !== "#"), punkte = f[K.key] && /"points":40/.test(f[K.key]) ? 40 : null;
  if (js.length) f2.push("Skriptfehler: " + [...new Set(js)].slice(0, 3).join(" | ")); if (/BÖSE/.test(stand)) f2.push("Daten aus dem Speicher wurden als Programm ausgeführt");
  if (punkte && !stand.includes("|40|")) f2.push("Punkte verloren: " + stand);
  if (!f.sperre && !f.voll) { const soll = DEFEKT.test(name); if (meldung[0] !== soll) f2.push(soll ? "keine Meldung über den beschädigten Lernstand" : "falsche Meldung über einen beschädigten Lernstand"); if (soll ? meldung[1] !== f[K.key] : meldung[1] !== null) f2.push(soll ? "keine Kopie des beschädigten Lernstands" : "unnötige Kopie"); }
  else if (!/#false/.test(stand)) f2.push("App hält gesperrten Speicher für benutzbar");
  const ohneKopie = !!(f.voll && f[K.key]); if (meldung[0] && meldung[2] !== ohneKopie) f2.push("Meldung sagt nicht richtig, ob es eine Kopie gibt"); if (ohneKopie && !meldung[0]) f2.push("keine Meldung über den beschädigten Lernstand");
  if (!f.sperre) { js.length = 0; await p.goto(U); await p.waitForTimeout(150); const neu = await p.evaluate((ohne) => { try { return main.innerText.length < 50 ? "leer" : dlg.open && !ohne && /repariert/.test(dlg.innerText) ? "Meldung kommt noch einmal" : ""; } catch (e) { return e.message; } }, ohneKopie); if (neu || js.length) f2.push("nach dem Neuladen: " + (neu || js[0])); }
  pruef(!f2.length, "English Club, " + name, [...new Set(f2)].slice(0, 6).join(" · ")); await c.close();
};
const liste = Object.entries(faelle).filter(([n]) => !nur || n.includes(nur)); await Promise.all([0, 1].map(async () => { while (liste.length) await einer(liste.shift()); })); 
// ---------- ein heiler, voller Lernstand: die Reparatur ändert nichts ----------
if (!nur) {
  const c = await b.newContext({ serviceWorkers: "block" }), p = await c.newPage(); await p.goto(U); await p.waitForSelector(".bereiche");
  const r = await p.evaluate(async () => {
    ansage.auto = false; if (dlg.open) closeSheet(); const sieh = []; Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak() {}, cancel() {}, resume() {}, pause() {}, getVoices: () => [] } });
    const runde = (n = 200) => { while (title !== "Ergebnis" && n--) { const r = round; if (!mode) { answer(r.i % 4 > 0); continue; } if (mode === 4) { const B = r.batch; B.forEach((w, i) => [0, 1].forEach((d) => [...document.querySelectorAll(".paare button")].find((x) => x.getAttribute("onclick").includes("pick(" + i + "," + d + ",")).click())); continue; } answer(r.i % 4 > 0); next(); } clearInterval(timer); };
    for (const [m, r2, k, t] of [[0, 0, 0, 0], [1, 0, 0, 0], [1, 0, 1, 0], [1, 0, 2, 1], [4, 0, 0, 0], [5, 0, 0, 0], [6, 0, 0, 0]]) for (const u of [0, 1, 2]) { configure(2, m, r2); unit = u; kind = k; test = t; start("", 4); runde(); }
    for (const j of packSeiten(-2)) { packStart(j, -2); runde(); } daily(); runde(); p.points = 900; save();
    for (const f of [() => { p.tueten = 2; sammeln(0); document.querySelector("main button.primary").click(); }, () => { p.ks = 3; truhen(); }, () => boutique(0), () => modenschau(), () => { p.sticker[3] = "a1"; p.kauf.push("h12"); p.hat = HUETE[1][0]; p.truhe = { s: 1, t: 2 }; p.lv = 2; p.gf["3:abc"] = [1, day() + 1]; }]) try { f(); } catch (e) { sieh.push(e.message); }
    if (dlg.open) closeSheet(); duellStart(5); runde(); save(); const u = JSON.parse(JSON.stringify(db.users)), felder = Object.keys(p).length, karten = Object.keys(p.cards).length, defekt = Object.entries(u).filter(([, x]) => heilen(x)).map(([i]) => i + ": " + Object.keys(x = db.users[i]).filter((k) => JSON.stringify(u[i][k]) !== JSON.stringify(x[k])).join());
    return { felder, karten, defekt, sieh };
  });
  pruef(!r.defekt.length && r.karten > 30 && r.felder > 30 && !r.sieh.length, "English Club: Ein heiler Lernstand bleibt unverändert", JSON.stringify(r)); await c.close();
}

// ---------- zwei Fenster ----------
if (!nur || /Fenster/.test(nur)) {
  const wechsel = (x) => x.evaluate(() => { dispatchEvent(new Event("focus")); }).catch(() => {});
  let c = await b.newContext({ serviceWorkers: "block" }), A = await c.newPage(), B = await c.newPage(); const js = [];
  for (const x of [A, B]) { x.on("pageerror", (e) => js.push(e.message)); await x.goto(U); await x.waitForSelector(".bereiche"); await x.evaluate(() => { ansage.auto = false; if (dlg.open) closeSheet(); }); }
  const lerne = (x, von, n) => x.evaluate(([von, n]) => { for (const w of words.slice(von, von + n)) card(w).level = 3; p.points += n; save(); }, [von, n]), zahl = (x) => x.evaluate(() => p.points + "/" + Object.values(p.cards).filter((y) => y.level === 3).length);
  await lerne(A, 0, 10); await B.waitForFunction(() => p.points === 10, null, { timeout: 5000 }).catch(() => {}); await lerne(B, 20, 5); await A.waitForFunction(() => p.points === 15, null, { timeout: 5000 }).catch(() => {});
  await B.evaluate(() => { configure(2, 1, 0); start("", 4); }); await lerne(A, 40, 3); await B.waitForTimeout(300); const mitten = await B.evaluate(() => title && !!document.querySelector(".options")); await B.evaluate(() => { answer(true); }); await A.waitForTimeout(300);
  const e = [await zahl(A), await zahl(B)], neu = await c.newPage(); await neu.goto(U); await neu.waitForSelector(".bereiche"); e.push(await zahl(neu));
  pruef(new Set(e).size === 1 && /^18\/18$/.test(e[0]) && mitten && !js.length, "English Club in zwei Fenstern: Beide zeigen denselben Lernstand, nichts geht verloren, eine laufende Übung bleibt offen", e.join(" · ") + (js.length ? " · " + js[0] : ""));
  // Tierprofil: Jedes Fenster behält sein eigenes Tier, und die Fenster schreiben nicht endlos hin und her
  await A.evaluate(() => user(3)); await B.waitForTimeout(400); const vor = await A.evaluate((k) => localStorage.getItem(k), K.key); await A.waitForTimeout(500); const nach = await A.evaluate((k) => localStorage.getItem(k), K.key), tier = [await A.evaluate(() => db.id), await B.evaluate(() => db.id)];
  pruef(vor === nach && tier.join() === "3,1", "English Club in zwei Fenstern: Jedes behält sein Tier, kein Hin und Her beim Speichern", tier.join()); await c.close();
  c = await b.newContext({ serviceWorkers: "block" }); A = await c.newPage(); B = await c.newPage(); const V = BASIS + "index.html", laden = async (x) => { await x.waitForFunction(() => { try { return ALL.length > 0 && !!window.vtCourse; } catch { return false; } }, null, { timeout: 40000 }); await x.waitForTimeout(500); };
  for (const x of [A, B]) { await x.goto(V + "?direkt"); await laden(x); }
  await B.goto(V); await B.locator('#auswahl [data-design="dunkel"]').click(); await laden(B);
  const lerneV = (x, von, n) => x.evaluate(([von, n]) => { for (const q of ALL.slice(von, von + n)) srsMap[makePairId(q)] = { level: 3, errors: 0, wrong: 0, lastWrong: 0, nextDue: Date.now() + 9e8, ease: 2.5, act: 1 }; save.srs(); }, [von, n]), zahlV = (x) => x.evaluate(() => Object.keys(srsMap).length);
  await lerneV(A, 0, 10); await B.waitForTimeout(300); const warnt = await B.evaluate(() => !document.getElementById("runtime-error-banner").classList.contains("hidden"));
  await Promise.all([B.waitForNavigation({ timeout: 15000 }).catch(() => {}), wechsel(B)]); await laden(B);
  const nachher = await B.evaluate(() => ({ auswahl: !!document.querySelector("#auswahl"), hinweis: /Neuerer Lernstand übernommen/.test((document.querySelector("#vt-stand") || {}).innerText || "") })); await lerneV(B, 20, 5);
  let mal = 0; B.on("framenavigated", () => mal++); await wechsel(B); await B.waitForTimeout(700);
  await Promise.all([A.waitForNavigation({ timeout: 15000 }).catch(() => {}), wechsel(A)]); await laden(A); const v = [await zahlV(A), await zahlV(B)];
  pruef(v.join() === "15,15" && warnt && !nachher.auswahl && nachher.hinweis && mal === 0, "VokabelTrainer in zwei Fenstern: Beim Wechsel gilt der neuere Lernstand, nichts geht verloren", JSON.stringify({ karten: v, warnt, ...nachher, unnoetigNeu: mal })); await c.close();
}
await b.close(); if (!zeilen.length) pruef(false, "Kein Fall passt zum Aufruf, es wurde nichts geprüft", nur);
const fehl = zeilen.filter((z) => /^FEHL/.test(z)).length, satz = `${zeilen.length - fehl} OK, ${fehl} FEHL`; console.log("Ergebnis: " + satz); bericht("Lernstand", zeilen, satz); process.exit(fehl ? 1 : 0);
