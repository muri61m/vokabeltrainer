// Prüft die eigenen Funktionen des English Club (gelb/index.html): Schreiben mit Buchstabenvergleich und Tippfehlern,
// „Weiß ich nicht“, Medaillen, Croissant-Stunde, „⚑ Melden“, Sammelkarten, Beispielsätze, Lückensätze, Grammatikfehler, Neuigkeiten,
// Sicherung und alte Lernstände.
// Aufruf: node tests/club.mjs [Ordner für Bilder]
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), DATEI = pathToFileURL(path.join(ROOT, "gelb", "index.html")).href, BILDER = process.argv[2];
const funde = [], jsFehler = [], fremd = new Set(); const pruef = (ok, name, mehr = "") => { console.log((ok ? "OK    " : "FEHL  ") + name + (ok || !mehr ? "" : " · " + mehr)); if (!ok) funde.push(name + (mehr ? " · " + mehr : "")); };
const browser = await chromium.launch();
const neu = async (zeit, breite = 390) => {
  const c = await browser.newContext({ viewport: { width: breite, height: 844 } }); const p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => jsFehler.push(e.message)); p.on("request", (r) => { if (/^https?:/.test(r.url())) fremd.add(r.url()); });
  await c.route(/^https?:/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  if (zeit) await p.clock.install({ time: new Date(zeit) });
  await p.goto(DATEI); await p.waitForSelector(".course"); await p.evaluate(() => closeSheet()); return p;
};
const bild = async (p, name) => { if (BILDER) await p.screenshot({ path: path.join(BILDER, name + ".png"), fullPage: true }); };

try {
  const p = await neu("2027-01-12T10:00:00");
  // 1 · Schreiben
  const urteil = await p.evaluate(() => {
    const t = (v, a, w = [a, "x", "", 0], de = false) => erlaubt(a, w).some((x) => falten(x) == falten(v)) ? "richtig" : erlaubt(a, w).some((x) => tippfehler(norm(v), norm(x), de)) ? "tipp" : "falsch";
    return [["school", "school", "richtig"], [" School ", "school", "richtig"], ["schoool", "school", "tipp"], ["shcool", "school", "tipp"], ["skool", "school", "falsch"], ["apple", "apples", "falsch"], ["tomorow", "tomorrow", "tipp"], ["dictionery", "dictionary", "tipp"], ["pencilcase", "pencil case", "tipp"], ["bok", "book", "falsch"], ["cat", "car", "falsch"],
      ["horse", "house", "falsch"], ["quite", "quiet", "falsch"], ["weather", "whether", "falsch"], ["desert", "dessert", "falsch"], ["whether", "weather", "falsch"], ["angry", "hungry", "falsch"], ["thirteen", "thirty", "falsch"], ["sixty", "sixteen", "falsch"], ["feeling", "feeding", "falsch"], ["", "school", "falsch"], ["yogurt", "yoghurt", "richtig"], ["cant have", "can't have", "falsch"]]
      .map(([v, a, soll]) => [v, a, soll, t(v, a)]).concat([["Aepfel", "Äpfel", "richtig", t("Aepfel", "Äpfel", ["apples", "Äpfel", "", 1], true)], ["Apfel", "Äpfel", "falsch", t("Apfel", "Äpfel", ["apples", "Äpfel", "", 1], true)], ["Strasse", "Straße (Verkehrsweg)", "richtig", t("Strasse", "Straße (Verkehrsweg)", ["road", "Straße (Verkehrsweg)", "", 20], true)]]).filter((x) => x[2] != x[3]);
  });
  pruef(!urteil.length, "Schreiben: richtig, Tippfehler und falsch werden unterschieden", JSON.stringify(urteil));
  // Keine Karte darf mit der Lösung einer anderen Karte als „Tippfehler“ durchgehen
  const verwechselt = await p.evaluate(() => { const out = []; for (const d of [0, 1]) { const nachLaenge = new Map(), alle = words.map((w) => [w, erlaubt(w[d], w).map(norm)]); for (const e of alle) for (const v of new Set(e[1])) { const l = v.length; if (!nachLaenge.has(l)) nachLaenge.set(l, []); nachLaenge.get(l).push([v, e]); }
    for (const [w, a] of alle) for (const s of a) for (const l of [s.length - 1, s.length, s.length + 1]) for (const [v, e] of nachLaenge.get(l) || []) if (v != s && e[0] != w && !a.includes(v) && v[0] == s[0] && tippfehler(v, s, !!d)) out.push(v + " statt " + s); } return out; });
  pruef(!verwechselt.length, "Schreiben: keine andere Karte zählt als Tippfehler", verwechselt.slice(0, 8).join(", "));
  const schreiben = async (eingabe) => { await p.evaluate(() => { configure(0, 1, 1); test = 1; order = 0; start(); }); if (eingabe !== null) await p.fill("#entry", eingabe); };
  await p.evaluate(() => { configure(0, 1, 1); test = 1; order = 0; start("", 99); round.i = byUnit[0].findIndex((w) => w[0] == "calculator"); ask(); });
  await p.fill("#entry", "calkulatr"); await p.click("form .primary");
  const v1 = await p.evaluate(() => ({ html: document.querySelector(".verg").innerHTML, rot: [...document.querySelectorAll(".verg u")].map((x) => x.textContent).join("|"), gruen: [...document.querySelectorAll(".verg p:nth-of-type(2) i")].map((x) => x.textContent).join("|"), klasse: document.querySelector("#entry").className, falsch: round.wrong.length }));
  pruef(v1.rot === "k|_" && v1.gruen === "c|o" && v1.klasse === "bad" && v1.falsch === 1, "Vergleich: falsche und fehlende Buchstaben rot, richtige grün", JSON.stringify(v1)); await bild(p, "schreiben_falsch");
  await p.evaluate(() => { round.i = byUnit[0].findIndex((w) => w[0] == "dictionary"); round.wrong = []; ask(); }); await p.fill("#entry", "dictionery"); await p.click("form .primary");
  const v2 = await p.evaluate(() => ({ text: document.querySelector("#feedback").innerText, ok: round.correct, falsch: round.wrong.length })); await bild(p, "schreiben_tippfehler");
  pruef(/Tippfehler/.test(v2.text) && v2.ok === 1 && v2.falsch === 0, "Kleiner Tippfehler zählt mit Hinweis", JSON.stringify(v2));
  await p.click('button:has-text("als falsch zählen")'); const v3 = await p.evaluate(() => ({ ok: round.correct, falsch: round.wrong.map((w) => w[0]), lvl: p.cards.dictionary.level }));
  pruef(v3.ok === 0 && v3.falsch[0] === "dictionary" && v3.lvl === 1, "„Das wusste ich nicht“ zählt den Tippfehler als falsch", JSON.stringify(v3));
  await schreiben(""); await p.click("form .primary"); pruef(await p.evaluate(() => !round.done && /Schreib zuerst/.test(document.querySelector("#feedback").innerText)), "Leere Eingabe zählt nicht als Fehler");
  await p.click("#weiss"); pruef(await p.evaluate(() => round.done && round.wrong.length === 1 && /Kein Problem/.test(document.querySelector("#feedback").innerText) && !document.querySelector("#weiss")), "„Weiß ich nicht“ zeigt die Lösung und zählt als falsch");
  await p.evaluate(() => { configure(0, 1); start(); }); pruef(await p.locator("#weiss").count() === 1, "„Weiß ich nicht“ auch beim Ankreuzen"); await p.click("#weiss"); pruef(await p.locator(".options .good").count() === 1, "Ankreuzen: „Weiß ich nicht“ zeigt die richtige Antwort");
  const boese = await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = vergleich("<img src=x onerror=alert(1)>", "book"); return d.querySelectorAll("img,script").length; }); pruef(boese === 0, "Eingaben werden nur als Text angezeigt");
  await p.evaluate(() => { g = 2; gstart(2, [banks[2][0]]); }); await p.fill("#entry", "xyz"); await p.click("form .primary"); pruef(await p.locator(".verg").count() === 1, "Grammatik: Vergleich beim Schreiben"); await bild(p, "grammatik_schreiben");
  await p.evaluate(() => verbStart(0)); await p.fill("#pastV", "goedd"); await p.click("form .primary"); pruef(await p.locator(".verg").count() === 1, "Verben: Vergleich bei falscher Form");

  // 2 · Medaillen
  const m = await p.evaluate(() => {
    const runde = (art, ok, sek) => { medWahl(ART.findIndex((x) => x[0] == art)); start(); round.correct = ok; round.i = round.a.length; round.zeit = sek * 1000 * round.a.length; const vor = p.points; finish(); return { m: medaille(art, unit), plus: p.points - vor, text: main.innerText }; };
    p.abz = {}; p.records = {}; p.weekly = { 0: week(), 1: week() }; p.log.writing = 300; p.log.quiz = p.log.record = true; p.daily = 100; unit = 0; const n = byUnit[0].length, e = [];
    e.push(runde("s", Math.ceil(n * .8), 0).m, runde("s", Math.ceil(n * .9), 0).m, runde("s", n - 1, 0).m); const gold = runde("s", n, 0); e.push(gold.m, gold.plus, runde("s", 0, 0).m);
    e.push(runde("z", n, 3).m, runde("b", n, 2.5).m, runde("b", n, 1.9).m, medaille("t", 0)); unit = 1; e.push(runde("z", byUnit[1].length, 4).m, runde("t", 5, 0).m);
    return { e, text: gold.text.slice(0, 200) };
  });
  pruef(JSON.stringify(m.e) === "[1,2,2,3,20,3,3,2,3,3,2,0]" && /Goldmedaille/.test(m.text), "Medaillen: Bronze ab 80 %, Silber ab 90 %, Gold bei 100 % und im Tempo, keine geht verloren", JSON.stringify(m));
  await p.evaluate(() => setup(0)); pruef(await p.locator(".medaillen .hat").count() === 4, "Kapitelseite zeigt die vier Medaillen"); await bild(p, "kapitel"); await p.evaluate(() => album()); await bild(p, "trophaeen"); await p.evaluate(() => home(0)); await bild(p, "start"); pruef(/🥇/.test(await p.locator(".chapter", { hasText: "At school" }).first().innerText()), "Startseite zeigt Medaillen am Kapitel");
  const gm = await p.evaluate(() => { g = 0; gteil = false; const l = (n, ok, typ) => { gtype = typ; gsize = 20; gdeck = banks[0].slice(0, n); gpos = n; gcorrect = ok; errors = []; gask(); return medaille("g", 0); }; return [l(5, 5, 0), l(20, 20, 1), l(20, 18, 2), l(20, 20, 0)]; }); pruef(JSON.stringify(gm) === "[0,0,2,3]", "Grammatik: Medaille erst ab 10 Sätzen und nicht mit Karteikarten", JSON.stringify(gm));

  // 3 · Croissant-Stunde
  const abend = await neu("2027-01-12T19:20:00"), s1 = await abend.evaluate(() => { const vor = p.points, a = reward(20), b = reward(5, true); return { text: main.innerText.includes("Croissant-Stunde!") && /noch 40 Minuten/.test(main.innerText), plus: p.points - vor, a, b, tag: p.daily, extra: p.log.stunde, voll: (p.daily = 90, reward(30)), tag2: p.daily }; }); await bild(abend, "croissant_stunde");
  pruef(s1.text && s1.plus === 50 && s1.a === 40 && s1.b === 10 && s1.tag === 20 && s1.extra === 25 && s1.voll === 20 && s1.tag2 === 100, "Croissant-Stunde: 19 bis 20 Uhr doppelt, Tagesgrenze bleibt", JSON.stringify(s1));
  await abend.clock.fastForward(41 * 60 * 1000); pruef(await abend.evaluate(() => !document.querySelector("#stunde").innerHTML && reward(1, true) === 1), "Croissant-Stunde: Hinweis verschwindet um 20 Uhr, danach zählt alles einfach");
  const vorher = await neu("2027-01-12T18:59:30"); const s2 = await vorher.evaluate(() => [reward(1, true), document.querySelector("#stunde").innerHTML]); await vorher.clock.fastForward(60000); pruef(s2[0] === 1 && !s2[1] && await vorher.evaluate(() => /Croissant-Stunde/.test(document.querySelector("#stunde").innerText)), "Croissant-Stunde: Hinweis erscheint um 19 Uhr von selbst");

  // 4 · Melden
  await p.evaluate(() => { configure(0, 1, 1); test = 1; order = 0; start(); }); await p.fill("#entry", "falsches wort"); await p.click(".flagge");
  await p.click('button:has-text("Auf diesem Gerät speichern")'); pruef(await p.evaluate(() => dlg.open && /Kreuze an/.test(document.querySelector("#mMsg").textContent)), "Melden: leere Meldung wird nicht gespeichert"); await bild(p, "melden");
  await p.check('[name=art][value="0"]'); await p.fill("#mNotiz", "Test <b>Notiz</b>"); const [popup] = await Promise.all([p.context().waitForEvent("page"), p.click('button:has-text("auf GitHub melden")')]);
  const u = new URL(popup.url()); await popup.close(); const koerper = u.searchParams.get("body") || "";
  pruef(u.origin + u.pathname === "https://github.com/muri61m/vokabeltrainer/issues/new" && u.searchParams.get("labels") === "meldung" && /^Meldung \(English Club\): book – Buch/.test(u.searchParams.get("title")) && /gelb\/index\.html/.test(koerper) && /falsches wort/.test(koerper) && /Übersetzung falsch/.test(koerper), "Melden: fertige GitHub-Meldung mit Karte, Problem und Eingabe", u.search.slice(0, 300));
  await p.evaluate(() => { closeSheet(); meldeListe(); }); pruef(await p.locator(".box").count() === 1 && await p.locator(".box b b").count() === 0 && /Test <b>Notiz<\/b>/.test(await p.innerText("main")), "Melden: Liste im Profil zeigt die Meldung als Text"); await bild(p, "meldeliste");
  await p.click('.box button:has-text("Löschen")'); pruef(await p.locator(".box").count() === 0, "Melden: Meldung lässt sich löschen");
  const stellen = await p.evaluate(() => { const out = []; const sieh = (n) => { const b = document.querySelector(".melden"); if (!b) return out.push(n + ": kein Knopf"); melden(); if (!(meldung.karte || meldung.text).trim()) out.push(n + ": leer"); closeSheet(); }; rule(3); sieh("Regel"); gstart(0); sieh("Grammatik"); verbStart(0); sieh("Verben"); beginCheck(1); sieh("Test"); workshop(0, 0); sieh("Text"); configure(0, 4); start(); sieh("Zuordnen"); searchPage(); sieh("Wörterbuch"); topic = 1; begin(); sieh("Koffer"); return out; }); pruef(!stellen.length, "Melden geht aus allen Übungen", stellen.join("; "));

  // 6 · Sammelkarten
  const k = await p.evaluate(() => {
    const e = {}; e.karten = sammelAlle.length; e.voll = serien.every((s) => s.k.length === 12 && s.k.every((x) => x.length === 5 && x.every((y) => y.trim()))); e.namen = new Set(serien.flatMap((s) => s.k.map((x) => x[0]))).size;
    p.sammel = {}; p.tueten = 0; p.points = 0; e.start = tuetenOffen(); p.points = 149; e.offen = tuetenOffen(); tuete(); e.nach = tuetenOffen(); e.summe = Object.values(p.sammel).reduce((a, b) => a + b, 0); e.punkte = p.points; tuete(); tuete(); const s = Object.values(p.sammel).reduce((a, b) => a + b, 0); tuete(); e.leer = Object.values(p.sammel).reduce((a, b) => a + b, 0) === s && s === 9;
    p.sammel = { a1: 4, b2: 1 }; tauschen(2, 11); e.tausch = JSON.stringify(p.sammel); closeSheet(); tauschen(3, 1); e.keinTausch = !p.sammel.d2; closeSheet();
    const z = [0, 0, 0]; for (let i = 0; i < 20000; i++) z[rang(ziehen()[1])]++; e.anteile = z.map((x) => Math.round(x / 200)); return e;
  });
  pruef(k.karten === 72 && k.voll && k.namen === 72 && k.start === 1 && k.offen === 3 && k.nach === 2 && k.summe === 3 && k.punkte === 149 && k.leer && k.tausch === '{"a1":1,"b2":1,"c12":1}' && k.keinTausch && Math.abs(k.anteile[0] - 70) < 3 && Math.abs(k.anteile[1] - 22) < 3 && Math.abs(k.anteile[2] - 8) < 2, "Sammelkarten: 72 Karten, Tüten je 50 Croissants, Tausch und Häufigkeit wie beschrieben", JSON.stringify(k));
  await p.evaluate(() => { p.sammel = Object.fromEntries(sammelAlle.slice(0, 9).map(([s, i], n) => [sid(s, i), n % 3 + 1])); p.sammel.a12 = 1; p.points = 260; tuete(); }); await p.clock.fastForward(1500); await bild(p, "tuete"); await p.evaluate(() => sammeln(0)); await bild(p, "album"); await p.evaluate(() => sZeigen(0, 11)); if (BILDER) await p.screenshot({ path: path.join(BILDER, "karte.png") }); await p.evaluate(() => closeSheet());

  // 7 · Lückensätze
  const lk = await p.evaluate(() => {
    const e = { ohne: [], wahl: [], verrat: [], form: [] }, w = (x) => words.find((k) => k[0] === x), f = (x) => luecke(w(x)).form;
    for (const k of words) { const l = luecke(k); if (!l) { e.ohne.push(k[0]); continue; } const a = lueckenWahl(k); if (a.length !== 4 || a[0] !== l.form || new Set(a.map(norm)).size !== 4) e.wahl.push(k[0] + ": " + a.join(", ")); const s = satz(k)[0]; if (l.st.some(([a, b]) => !(a >= 0 && b > a && b <= s.length)) || lueckenSatz(k, false).replace(/<[^>]+>/g, "").includes(" " + l.form + " ") && l.form.length > 3) e.verrat.push(k[0]); }
    e.beispiele = ["begin", "implement restrictions"].map(f).join(); e.zwei = luecke(w("implement restrictions")).st.length;
    e.form = [["begin", "begin", true], ["beginning", "begin", true], ["start", "begin", false], ["implemented restrictions", "implement restrictions", true], ["implement rules", "implement restrictions", false]].filter(([v, k, soll]) => andereForm(v, w(k)) !== soll);
    e.paare = [["big", "wide"], ["ambiguous", "equivocal"]].filter(([a, b]) => !aehnlich.has(a < b ? a + "/" + b : b + "/" + a)); return e;
  });
  pruef(!lk.ohne.length && !lk.wahl.length && !lk.verrat.length, "Lückensätze: alle Karten haben eine Lücke und vier verschiedene Antworten", JSON.stringify([lk.ohne.slice(0, 5), lk.wahl.slice(0, 5), lk.verrat.slice(0, 5)]));
  pruef(lk.beispiele === "begins,implement restrictions" && lk.zwei === 2 && !lk.form.length && !lk.paare.length, "Lückensätze: getrennte Wörter, andere Formen und ähnliche Wörter werden erkannt", JSON.stringify(lk));
  const satzRunde = async (karten, art) => p.evaluate(([k, a]) => { configure(words.find((w) => w[0] === k[0])[3], 6); test = a; order = 0; start("", 9, k.map((x) => words.find((w) => w[0] === x))); }, [karten, art]);
  await satzRunde(["begin", "implement restrictions"], 0);
  const v7 = await p.evaluate(() => ({ text: document.querySelector(".lueckensatz").innerText, knoepfe: document.querySelectorAll(".options button").length, laut: !!document.querySelector("main [onclick*='hear()']") })); pruef(/^The lesson _+ at nine\.$/.test(v7.text) && v7.knoepfe === 4 && !v7.laut, "Lückensatz: Satz mit Lücke, vier Antworten, kein Ton vor der Antwort", JSON.stringify(v7)); await bild(p, "lueckensatz");
  await p.evaluate(() => [...document.querySelectorAll(".options button")].find((b) => /begins/.test(b.textContent)).click()); pruef(await p.evaluate(() => round.correct === 1 && document.querySelector("#feedback .satz mark").textContent === "begins" && p.cards.begin.level >= 2), "Lückensatz: richtige Antwort zählt für die Karte, das Wort ist im Satz markiert"); await bild(p, "lueckensatz_antwort");
  await p.evaluate(() => { test = 1; next(); }); pruef(await p.evaluate(() => document.querySelectorAll(".lueckensatz mark").length === 2 && /i_+ the r_+/.test(document.querySelector(".lueckensatz").innerText)), "Lückensatz schreiben: Anfangsbuchstaben stehen in beiden Lücken");
  await satzRunde(["begin"], 1); await p.fill("#entry", "begin"); await p.click("form .primary"); pruef(await p.evaluate(() => !round.done && /andere Form/.test(document.querySelector("#feedback").innerText)), "Lückensatz schreiben: andere Form ist ein Hinweis und kein Fehler"); await bild(p, "lueckensatz_form");
  await p.fill("#entry", "begins"); await p.click("form .primary"); pruef(await p.evaluate(() => round.done && round.correct === 1 && !round.wrong.length), "Lückensatz schreiben: richtige Form zählt");
  await satzRunde(["chair"], 1); const mitArtikel = await p.evaluate(() => { const r = [...["the ", "The ", ""]].map((a) => { round.done = false; round.correct = 0; ask(); document.querySelector("#entry").value = a + round.answer; typed(); return round.correct; }); return r.join(); }); pruef(mitArtikel === "1,1,1", "Lückensatz schreiben: ein zusätzlicher Artikel schadet nicht", mitArtikel);
  const alleSaetze = await p.evaluate(() => { const bad = []; for (const w of words) { configure(w[3], 6); test = 1; start("", 1, [w]); document.querySelector("#entry").value = round.answer; typed(); if (round.correct !== 1 || round.nah) bad.push(w[0] + " → " + round.answer); } return bad; }); pruef(!alleSaetze.length, "Lückensatz schreiben: die Lösung jeder Karte wird angenommen", alleSaetze.slice(0, 6).join("; "));
  const r7 = await p.evaluate(() => { const aus = {}; p.cards = {}; p.lv = 2; const s = scope(); p.cards[s[5][0]] = { level: 3, due: day() - 1 }; p.cards[s[9][0]] = { level: 3, due: day() + 9 }; lueckenRunde(); aus.n = round.a.length; aus.erste = round.a[0][0] === s[5][0] && round.a[1][0] === s[9][0]; aus.stufe = round.a.every((w) => levOf[w[3]] === 2); const arten = []; p.daily = 0; const vor = p.points; for (let i = 0; i < 10; i++) { arten.push(document.querySelector("#entry") ? "s" : "a"); if (document.querySelector("#entry")) { document.querySelector("#entry").value = round.answer; typed(); } else [...document.querySelectorAll(".options button")][round.opts.indexOf(round.answer)].click(); next(); } aus.arten = arten.join(""); aus.text = main.innerText; aus.plus = p.points - vor; [...document.querySelectorAll("main button")].find((b) => b.textContent === "Neue Runde").click(); aus.neu = round.tag; aus.back = backFn; return aus; });
  pruef(r7.n === 10 && r7.erste && r7.stufe && r7.arten === "asasasasas" && /Lückensätze geschafft/.test(r7.text) && r7.plus === 5 && r7.neu === "luecken", "Lückensätze: 10 Sätze der Stufe, Fälliges zuerst, abwechselnd ankreuzen und schreiben, 5 Croissants", JSON.stringify(r7));
  await p.evaluate(() => { setup(0); sm(6); }); pruef(await p.evaluate(() => !/Abfragerichtung/i.test(main.innerText) && /Antwortart/i.test(main.innerText)), "Kapitel: „Lückensatz“ lässt sich als Modus wählen"); await bild(p, "lueckensatz_modus");

  // 8 · Grammatikfehler
  const gf = await p.evaluate(() => {
    const e = {}, heute = day(); p.gf = {}; const warte = (n) => { p.gf[k][1] -= n; }, ab = () => p.gf[k][1] - heute; /* n Tage später */ const [a, b] = banks[0], k = "0:" + gfCode(a[0]);
    e.doppelt = banks.map((x, i) => [i, new Set(x.map((y) => y[0])).size - gfThema(i).size]).filter((x) => x[1]); // gleiche Kennung für verschiedene Fragen
    gfMerken(0, a, true); e.richtigNeu = Object.keys(p.gf).length; gfMerken(0, a, false); e.falsch = p.gf[k].join(); const schritte = [], ok = (r) => { gfMerken(0, a, r); schritte.push(p.gf[k][0]); }; ok(true); schritte.push(ab()); ok(true); warte(1); ok(true); schritte.push(ab()); warte(3); ok(true); ok(true); ok(false); schritte.push(ab()); e.schritte = schritte.join(); return e;
  });
  pruef(!gf.doppelt.length && gf.richtigNeu === 0 && /^0,/.test(gf.falsch) && gf.schritte === "1,1,1,2,3,3,3,0,0", "Grammatikfehler: heute, nach 1 und nach 3 Tagen, nach drei richtigen Antworten sitzt die Aufgabe", JSON.stringify(gf));
  const gz = await p.evaluate(() => {
    const e = {}, antwort = (richtig) => { if (gtype === 2) { document.querySelector("#entry").value = richtig ? ga[1] : "zzz"; gtippen(); } else [...document.querySelectorAll(".optionsG button")].find((b) => (b.textContent === ga[1]) === richtig).click(); };
    p.gf = {}; p.gstat = { 3: 40 }; p.abz = {}; g = 3; gsize = 10; gstart(0); for (let i = 0; i < 10; i++) { antwort(i > 2); gpos++; gask(); } e.gemerkt = gfOffen().length; e.stat = p.gstat[3];
    gstart(0, errors); for (let i = 0; i < 3; i++) { antwort(true); gpos++; gask(); } e.statNachFehlern = p.gstat[3]; e.medaille = medaille("g", 3); e.dran = gfDran().length;
    gfMerken(10, banks[10][4], false); gfMerken(20, banks[20][7], false); home(1); e.zeile = /2 Aufgaben heute dran/.test(main.innerText); gfSeite(); e.seite = [...document.querySelectorAll(".three b")].map((x) => x.textContent).join();
    gsize = 0; gfStart(2); const titel = new Set(); while (gpos < gdeck.length) { titel.add(title); antwort(true); gpos++; gask(); } e.themen = titel.size; e.ende = /2 \/ 2/.test(main.innerText) && /Für heute ist alles geschafft/.test(main.innerText); e.nachher = gfDran().length; e.stat20 = p.gstat[20]; gsize = 20;
    rule(3); e.knopf = /Gemerkte Fehler üben · 3/.test(main.innerText); gfStart(0, 3); e.thema = gdeck.length;
    p.gf = {}; p.lv = 1; for (const t of [1, 2]) { beginCheck(t); const falschVor = Object.keys(p.gf).length; let falsch = 0; while (exam.i < exam.a.length) { const it = exam.a[exam.i], i = exam.opts.findIndex((o) => o !== it.a); if (it.ga) falsch++; examAnswer(i, document.querySelectorAll(".examOptions button")[i]); exam.i++; examAsk(); } e["test" + t] = Object.keys(p.gf).length - falschVor === falsch && falsch > 0; } e.ergebnis = /Grammatikfehler/.test(main.innerText);
    const gemerkt = p.gf; p.gf = {}; gfSeite(); e.leer = /Noch keine Fehler gemerkt/.test(main.innerText); p.gf = gemerkt; return e;
  });
  pruef(gz.gemerkt === 3 && gz.stat === 70 && gz.dran === 0 && gz.zeile && gz.seite === "2,3,0" && gz.themen === 2 && gz.ende && gz.nachher === 0 && gz.knopf && gz.thema === 3 && gz.test1 && gz.test2 && gz.ergebnis && gz.leer, "Grammatikfehler: Merken, Üben über Themen hinweg, Regel-Seite, Grammatikmix und Stufentest", JSON.stringify(gz));
  pruef(gz.statNachFehlern === 70 && gz.medaille === 0 && gz.stat20 === undefined, "„Fehler wiederholen“ hebt die Prozentzahl des Themas nicht an", JSON.stringify(gz));
  await p.evaluate(() => gfSeite()); await bild(p, "grammatikfehler"); await p.evaluate(() => home(1)); await bild(p, "grammatik_start"); await p.evaluate(() => pathway()); pruef(/Grammatikfehler/.test(await p.innerText("main")), "Lernweg zeigt fällige Grammatikfehler");

  // 9 · Version und Neuigkeiten
  const n9 = await p.evaluate(() => { const e = { ersteinrichtung: neuGesehen === NEU[0][0] && !neuHinweis(), ordnung: NEU.every(([n, d, t], i) => Number.isInteger(n) && /^\d{4}-\d\d-\d\d$/.test(d) && t.length > 20 && (!i || n < NEU[i - 1][0] && d <= NEU[i - 1][1])), n: NEU[0][0] }; home(0); e.fuss = document.querySelector(".ueber summary").textContent; profile(); e.profil = main.innerText.includes("Version " + NEU[0][0] + " vom"); neuSeite(); e.seite = document.querySelectorAll("main .box").length === NEU.length && !document.querySelector(".melden"); neuLeiste(); neuLeiste(); e.leiste = document.querySelectorAll("#neuLeiste").length; return e; });
  await bild(p, "neuigkeiten"); await p.click('#neuLeiste button:has-text("Später")');
  pruef(n9.ersteinrichtung && n9.ordnung && n9.fuss.endsWith("Version " + n9.n) && n9.profil && n9.seite && n9.leiste === 1 && await p.locator("#neuLeiste").count() === 0, "Version und Neuigkeiten: Fußzeile, Profil, Seite und Leiste", JSON.stringify(n9));

  // 5 · Beispielsätze
  const s = await p.evaluate(() => { satz(words[0]); const bekannt = new Set(words.map((w) => w[0])), zeilen = document.querySelector("#saetze").textContent.trim().split("\n").filter(Boolean), bad = [], je = levels.map((_, l) => [levelWords[l].filter((w) => satz(w)).length, levelWords[l].length]), gesehen = new Set();
    for (const z of zeilen) { const t = z.split("|"); if (t.length !== 3 || !t.every((x) => x.trim())) bad.push("Form: " + z); if (!bekannt.has(t[0])) bad.push("Karte fehlt: " + t[0]); if (gesehen.has(t[0])) bad.push("doppelt: " + t[0]); gesehen.add(t[0]); for (const x of t.slice(1)) { if (!/^[A-ZÄÖÜ„“‘0-9£]/.test(x) || !/[.!?…][”“’]?$/.test(x)) bad.push("Satzzeichen: " + x); if (/[<>&]|\s\s|\s[.,!?]/.test(x)) bad.push("Zeichen: " + x); } }
    return { je, bad, n: zeilen.length }; });
  pruef(!s.bad.length, `Beispielsätze: ${s.n} Karten mit Satz (${s.je.map(([a, b], i) => ["A1", "A2", "B1", "B2", "C1", "C2"][i] + " " + a + "/" + b).join(", ")})`, s.bad.slice(0, 10).join("; "));
  if (s.n) { await p.evaluate(() => { configure(0, 0); start(); }); pruef(await p.locator(".card .seite").count() === 1, "Karteikarte zeigt den Beispielsatz"); await bild(p, "karteikarte"); await p.evaluate(() => { configure(0, 1); start(); }); await p.click(".options button"); pruef(await p.locator("#feedback .satz").count() === 1, "Nach der Antwort erscheint der Beispielsatz"); await bild(p, "antwort"); }

  // Sicherung und alte Lernstände
  const sich = await p.evaluate(() => { p.abz = { s0: 3, z12: 2, b1: 9, x1: 3 }; p.sammel = { a1: 2, f12: 1, g1: 1, a13: 1 }; p.tueten = 7; p.log.stunde = 12; p.gf = { "0:abc": [1, 20500], "47:1x": [3, 0], "48:zz": [0, 1], "3:b": [7, 1], "4:<b>": [0, 1], "5:c": "x" }; const r = cleanProfile(JSON.parse(JSON.stringify({ format: "EnglishClub-1", user: p }))); return JSON.stringify([r.abz, r.sammel, r.tueten, r.log.stunde, r.gf]); });
  pruef(sich === '[{"s0":3,"z12":2},{"a1":2,"f12":1},7,12,{"0:abc":[1,20500],"47:1x":[3,0]}]', "Sicherung behält Medaillen, Sammelkarten und Grammatikfehler, Unbekanntes fällt weg", sich);
  const alt = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); alt.on("pageerror", (e) => jsFehler.push("alter Stand: " + e.message));
  await alt.addInitScript(() => { if (!localStorage.getItem("englishclub23v1")) localStorage.setItem("englishclub23v1", JSON.stringify({ id: 1, users: { 1: { points: 320, cards: { book: { level: 4, due: 20000, fav: true }, pen: { level: 2, due: 20001 } }, best: { speed10: 21000 }, streak: 3, stars: 5, date: 20000, log: { cards: 5, writing: 20, bonus: 0, blitz: 1 }, daily: 40, medals: { "2900-0": "Unit 1 · Part A · 91 % · 1.12.2026" }, weekly: { 0: 2900 }, records: { 0: 91, 1: 100 }, hat: "🎀", gstat: { 0: 85 }, lv: 0, results: { test0: 80 }, criteria: {}, drafts: { 2: "Mein Text" }, intro: 2, last: 19999, until: 0 } } })); });
  await alt.goto(DATEI); await alt.waitForSelector(".course");
  const a = await alt.evaluate(() => { save(); const x = JSON.parse(localStorage.getItem("englishclub23v1")).users[1]; return { punkte: x.points, buch: x.cards.book, urkunde: Object.keys(x.medals).length, entwurf: x.drafts[2], serie: x.streak, silber: medaille("t", 0), gold: medaille("t", 1), tueten: tuetenOffen() }; });
  pruef(a.punkte === 320 && a.buch.level === 4 && a.buch.fav && a.urkunde === 1 && a.entwurf === "Mein Text" && a.serie === 3 && a.silber === 2 && a.gold === 3 && a.tueten === 7, "Alter Lernstand bleibt erhalten, alte Bestwerte bringen ihre Medaille", JSON.stringify(a));

  const hin = await alt.evaluate(() => ({ da: /App aktualisiert · Version \d+ vom/.test(main.innerText), gf: JSON.stringify(p.gf), gstat: p.gstat[0] })); await bild(alt, "hinweis_update"); await alt.click('.neu button:has-text("OK")'); const weg = await alt.evaluate(() => !document.querySelector(".neu")); await alt.reload(); await alt.waitForSelector(".course");
  pruef(hin.da && hin.gf === "{}" && hin.gstat === 85 && weg && await alt.evaluate(() => !document.querySelector(".neu")), "Nach einem Update erscheint der Hinweis genau einmal", JSON.stringify(hin));

  // Darstellung auf schmalen und breiten Geräten
  await Promise.all([320, 390, 768, 1280].map(async (b) => { const q = await neu("2027-01-12T19:05:00", b); const breit = await q.evaluate(() => { const out = [], sieh = (n) => { if (document.documentElement.scrollWidth > innerWidth) out.push(n + " " + document.documentElement.scrollWidth); if (/undefined|NaN|\[object/.test(main.innerText)) out.push("Text " + n); }; p.points = 500; home(0); sieh("Start"); plan(); sieh("Mein Tag"); closeSheet(); setup(0); sieh("Kapitel"); album(); sieh("Trophäen"); profile(); sieh("Profil"); for (let i = 0; i < 6; i++) { sammeln(i); sieh("Album " + i); } tuete(); sieh("Tüte"); sammelAlle.forEach(([s, i]) => { p.sammel[sid(s, i)] = 2; }); sammeln(1); sieh("volles Album"); sZeigen(1, 9); sieh("Karte"); if (dlg.scrollWidth > dlg.clientWidth) out.push("Karte Fenster"); closeSheet(); units.forEach((u, i) => { if (i % 9) return; configure(i, 1, 1); test = 1; start(); document.querySelector("#entry").value = "ein ganz anderes und ziemlich langes Wort"; typed(); sieh("Antwort " + i); }); units.forEach((u, i) => { if (i % 5) return; for (const a of [0, 1]) { configure(i, 6); test = a; start("", 1, [byUnit[i].slice().sort((x, y) => luecke(y).form.length - luecke(x).form.length)[0]]); sieh("Lückensatz " + i); if (a) { document.querySelector("#entry").value = "ein ganz anderes und ziemlich langes Wort"; typed(); } else document.querySelector(".options button").click(); sieh("Lückensatz Antwort " + i); } }); setup(0); sm(6); sieh("Modus Lückensatz"); for (let i = 0; i < 30; i++) gfMerken(i, banks[i][i], false); gfSeite(); sieh("Grammatikfehler"); home(1); sieh("Grammatik"); rule(4); sieh("Regel"); neuGesehen = 0; home(0); sieh("Update-Hinweis"); neuLeiste(); neuSeite(); sieh("Neuigkeiten"); { const b = document.querySelector("#neuLeiste"); if (b.scrollWidth > b.clientWidth) out.push("Leiste"); b.remove(); } melden(); if (dlg.scrollWidth > dlg.clientWidth) out.push("Melden Fenster"); closeSheet(); meldungenSichern([{ t: 1, wo: "x".repeat(200), karte: "y".repeat(200), art: ["a"], notiz: "z".repeat(300) }]); meldeListe(); sieh("Meldeliste"); return out; }); pruef(!breit.length, `Darstellung bei ${b} Punkten Breite`, breit.join("; ")); await q.context().close(); }));
  pruef(!jsFehler.length, "Keine Skriptfehler", jsFehler.slice(0, 5).join("; ")); pruef([...fremd].every((x) => x.startsWith("https://github.com/muri61m/")), "Keine Anfragen an fremde Server", [...fremd].slice(0, 3).join(", "));
} catch (e) { pruef(false, "Abbruch: " + String(e.message).split("\n")[0]); }
await browser.close();
if (funde.length) { fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "ergebnis", "club.md"), "## English Club\n\n" + funde.map((f) => "- " + f).join("\n") + "\n"); process.exitCode = 1; }
else console.log("Alles in Ordnung");
