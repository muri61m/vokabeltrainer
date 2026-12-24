// Inhaltsprüfung des English Club (gelb/index.html): wendet die Sprachregeln des Selbsttests aus dem VokabelTrainer (index.html)
// auf alle Karten, Beispielsätze, Grammatikaufgaben, Lesetexte und Erklärungen des English Club an, dazu eigene Regeln.
// Aufruf: node tests/club_inhalt.mjs [datei.html] [--json]   (Standard: gelb/index.html)
// Rückgabe: 0 = keine Funde · 1 = Funde · 2 = Prüfung lief nicht
// Geprüfte Fehlalarme, richtige Wörter und die Liste „Nie wieder“: tests/club_geprueft.json (siehe KORREKTUR.md, „English Club“).
// tests/club_woerter.txt: Bestand der deutschen Wörter, die nur im English Club vorkommen (geprüft am 24.12.2026).
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { clubTexte, satzMitLoesung, CLUB_DATEI } from "./club_texte.mjs"; import { bericht } from "./bericht.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2);
const datei = path.resolve(args.find((a) => !a.startsWith("--")) || CLUB_DATEI);
let d, ok, zahlen, frei = new Set();
// Geprüfter Fehlalarm = derselbe Text in derselben Liste („regel“); alle anderen Regeln prüfen den Text weiter
const listen = {}, benutzt = new Set(), melde = (liste, regel, quelle, hinweis, text = "") => { const k = liste + "|" + text; if (frei.has(k)) benutzt.add(k); else (listen[liste] ||= []).push({ regel, quelle, hinweis, text }); };
// Zahlwörter als Ziffern („twenty-one“ → 21, „the third of May“ → 3), wenn genau diese Ziffern im deutschen Satz stehen
const E = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), Z = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "), wert = new Map([["one hundred", 100], ["one thousand", 1000]]);
E.forEach((w, i) => wert.set(w, i + 1)); "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth".split(" ").forEach((w, i) => wert.set(w, i + 1));
Z.forEach((z, i) => { const n = (i + 2) * 10; wert.set(z, n).set(z.replace(/y$/, "ieth"), n); for (let k = 1; k < 10; k++) wert.set(z + "-" + E[k - 1], n + k).set(z + "-" + "first second third fourth fifth sixth seventh eighth ninth".split(" ")[k - 1], n + k); });
const reZahl = new RegExp("\\b(?:" + [...wert.keys()].sort((a, b) => b.length - a.length).join("|") + ")\\b", "gi"), ziffern = (en, de) => /\d/.test(de) && !/\d/.test(en) ? en.replace(/\bnine fifty-nine\b/, () => /\b9 Uhr 59\b/.test(de) ? "9:59" : "nine fifty-nine").replace(reZahl, (w) => { const n = wert.get(w.toLowerCase()); return new RegExp("(?<!\\d)" + n + "(?!\\d)").test(de) ? n : w; }) : en;
const browser = await chromium.launch();
try {
  ok = JSON.parse(fs.readFileSync(path.join(ROOT, "tests", "club_geprueft.json"), "utf8"));
  frei = new Set(ok.texte.map((x) => x.regel + "|" + x.text));
  const woerter = fs.readFileSync(path.join(ROOT, "tests", "club_woerter.txt"), "utf8").split("\n").filter((z) => z && !z.startsWith("#"));
  if (woerter.length < 2000) throw new Error("tests/club_woerter.txt ist unvollständig");
  d = await clubTexte(browser, datei);
  // Alle Texte: [Quelle, Sprache, Text, ganzer Satz?]
  const karte = (k) => "Karte „" + k.wort + "“ (" + k.stufe + ")", thema = (i) => "Grammatik " + (i + 1) + " „" + d.themen[i].titel + "“", ganz = (t) => /[.!?…][”“’"]?$/.test(t);
  const texte = [], paare = d.karten.map((k) => [k.wort, k.de]), saetze = [];
  for (const k of d.karten) {
    texte.push([karte(k), "en", k.wort, false], [karte(k), "de", k.de, false]);
    if (k.satzEn && k.satzDe) { texte.push([karte(k) + ", Satz", "en", k.satzEn, true], [karte(k) + ", Satz", "de", k.satzDe, true]); saetze.push([k.satzEn, k.satzDe, karte(k)]); }
    else melde("Vollständigkeit", "Beispielsatz fehlt", karte(k), "");
  }
  d.banken.forEach((b, i) => { if (i !== 6) for (const x of b) { const t = satzMitLoesung(x); texte.push([thema(i), "en", t, ganz(t)]); } });
  for (const a of d.aufgaben) { texte.push([a.quelle, "mix", a.frage, false], [a.quelle, "mix", a.loesung, false]); a.falsch.forEach((f) => texte.push([a.quelle, "mix", f, false])); }
  for (const t of d.texte) texte.push([t.quelle, t.lang, t.text, t.lang === "en" && !t.wort]);
  for (const v of d.verben) { texte.push(["Verb „" + v.grund + "“", "de", v.de, false]); for (const f of [v.grund, v.past, v.pp]) texte.push(["Verb „" + v.grund + "“", "en", f.replace(/\//g, " "), false]); }

  // Regeln des VokabelTrainers: Rechtschreibung, Grammatik Englisch und Deutsch, Satz und Übersetzung, Satzform
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(ROOT, "index.html")).href + "?direkt");
  await page.waitForFunction(() => typeof vtLangResult === "function" && typeof vtLexCheck === "function" && typeof vtDeCheck === "function", null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(({ texte, saetze, paare, okDe, okW }) => {
    const out = { en: [], de: [], grammatik: [], deutsch: [], uebersetzung: [], bezug: [], form: [] }, revT = new Set(VT_REVIEWED.texts), revW = new Set([...okW, ...VT_REVIEWED.words]), bestand = new Set(okDe);
    const regeln = vtGrammarRules(), schon = new Set(), gesehen = new Set(), basis = vtLangResult(null, "sync");
    if (!basis || basis.error) throw new Error("Selbsttest lief nicht: " + (basis && basis.error));
    const M = basis.deModel, deU = [];
    for (const [q, l, t, satz] of texte) {
      const s = l + "|" + t; if (gesehen.has(s)) continue; gesehen.add(s);
      const kennt = l === "en" ? vtSpell.en : l === "mix" ? vtSpellMix : vtSpell.de;
      for (const w of vtTokens(t, l === "en" ? "en" : "de")) if (!schon.has(l + w) && !revW.has(w) && !(l !== "en" && bestand.has(w)) && !kennt(w)) { schon.add(l + w); out[l === "en" ? "en" : "de"].push(["unbekanntes Wort", q, w, t]); }
      if (revT.has(t)) continue;
      if (l === "en" && satz) vtGrammarCheck(regeln, vtPlain(t).replace(/’/g, "'")).forEach(([n, h]) => out.grammatik.push([n, q, h, t]));
      if (l === "de") deU.push([q, t]);
      vtFormCheck(t, l === "en" && !satz ? "Verbtabelle" : q, satz && /, Satz$/.test(q), out.form);
    }
    deU.forEach(([, t]) => vtDeLearn(M, t)); vtDeFinish(M, RUBRICS.flatMap((x) => (x.pairs || []).map((p) => p.de)).concat(paare.map((p) => p[1])));
    deU.forEach(([q, t]) => vtDeCheck(M, t, q, out.deutsch));
    const L = vtLexNew();
    RUBRICS.forEach((x) => (x.pairs || []).forEach((p) => vtLexLearn(L, p.en, p.de, true))); paare.forEach(([e, x]) => vtLexLearn(L, e, x, true));
    Object.values(DB.examples || {}).forEach((v) => { if (v && v.length >= 2) vtLexLearn(L, v[0], v[1], false); }); saetze.forEach(([, x, , e]) => vtLexLearn(L, e, x, false)); vtLexFinish(L);
    for (const [z, x, q, e] of saetze) if (!revT.has(e) && !revT.has(x)) { const u = [], b = []; vtTransCheck(z, x, q, u); vtLexCheck(L, e, x, q, b); for (const [f, l] of [[u, out.uebersetzung], [b, out.bezug]]) f.forEach(([r, s, h]) => l.push([r, s, String(h).split(": ")[0], e + " / " + x])); }
    return out;
  }, { texte, saetze: saetze.map(([e, x, q]) => [ziffern(e, x), x, q, e]), paare, okDe: woerter, okW: ok.woerter.map((x) => x.wort) });
  const vtNeu = await page.evaluate(() => VT_NEU);
  await page.close();
  const name = { en: "Rechtschreibung Englisch", de: "Rechtschreibung Deutsch", grammatik: "Grammatik Englisch", deutsch: "Grammatik Deutsch", uebersetzung: "Übersetzung", bezug: "Übersetzung gehört zum Satz", form: "Satzform" };
  for (const [k, l] of Object.entries(r)) for (const [regel, quelle, hinweis, text] of l) melde(name[k], regel, quelle, hinweis, text);

  // Eigene Regeln des English Club
  // 1. Pronomen passt zur Person: „Sophie and Ben … they“, „Sophie … she“ (Fehler vom 24.12.2026: „Try as Sophie might, they …“)
  const namen = [...new Set(d.banken.flatMap((b) => b.flatMap((x) => x.frage.match(/\p{Lu}\p{Ll}+(?= and \p{Lu}\p{Ll}+)|(?<=\p{Lu}\p{Ll}+ and )\p{Lu}\p{Ll}+/gu) || [])))], N = "(?:" + namen.join("|") + ")", zwei = new RegExp("\\b" + N + " and " + N + "\\b"), einer = new RegExp("\\b" + N + "\\b");
  if (namen.length < 20) throw new Error("nur " + namen.length + " Namen in den Grammatikaufgaben gefunden");
  d.banken.forEach((b, i) => { for (const x of b) { const t = satzMitLoesung(x).replace(/“We\b/, "“they"); if (einer.test(t) && (zwei.test(t) ? /\b(?:he|she)\b/.test(t) : /\bthey\b/.test(t) && !/“they/.test(t))) melde("Pronomen", "Person und Pronomen", thema(i), "ein Name mit „they“ oder zwei Namen mit „he/she“", t); } });
  // 2. Das Wort der Karte steht im Beispielsatz (auch gebeugt), damit der Satz zur Karte passt
  const unreg = new Map(); for (const v of d.verben) for (const f of [v.past, v.pp]) for (const y of f.split("/")) (unreg.get(v.grund) || unreg.set(v.grund, []).get(v.grund)).push(y.toLowerCase());
  const klein = (s) => s.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) || [], stamm = (w) => w.length <= 3 ? w : w.replace(/(?<![aeiou])(?:ies|ied|y)$/, "i").replace(/(?<=.{3})(?:es|ed|ing|s|e)$/, "").replace(/([^aeiou])\1$/, "$1");
  for (const k of d.karten) {
    if (!k.satzEn) continue;
    const im = klein(k.satzEn), st = new Set(im.map(stamm)), fehlt = klein(k.wort.replace(/\([^)]*\)|…/g, " ")).filter((w) => !/^(?:to|a|an|the|be|is|are|am|was|were|do|does|one's|someone|somebody|something|sb|sth|your|my|his|her|their|our|its|oneself|yourself|myself|i|you|we|they|he|she|it)$/.test(w)).filter((w) => !im.includes(w) && !im.includes(w + "es") && !st.has(stamm(w)) && !(unreg.get(w) || []).some((f) => im.includes(f)));
    if (fehlt.length) melde("Kartenwort im Satz", "Wort fehlt", karte(k), fehlt.join(", "), k.satzEn);
  }
  // 3. Übung „Lückensätze“: Das Kartenwort wird im Satz gefunden, steht kein zweites Mal da und hat vier verschiedene Antworten
  for (const k of d.karten) {
    if (!k.satzEn) continue;
    if (!k.luecke) { melde("Lückensatz", "keine Lücke gefunden", karte(k), "Das Kartenwort muss im Satz stehen, gebeugt oder mit höchstens sechs Wörtern dazwischen", k.satzEn); continue; }
    if (k.luecke.doppelt) melde("Lückensatz", "Lösung verraten", karte(k), "Das Kartenwort steht ein zweites Mal im Satz", k.satzEn);
    if (new Set(k.luecke.wahl.map((x) => x.toLowerCase())).size !== 4) melde("Lückensatz", "zu wenig Antworten", karte(k), k.luecke.wahl.join(", "), k.satzEn);
  }
  // 4. Neuigkeiten: gleiche Nummer und gleiches Datum wie in VT_NEU (index.html); jede neue Zeile zum English Club steht auch in NEU
  for (const x of d.neu) if (vtNeu[vtNeu.length - x.nr]?.[0] !== x.datum) melde("Neuigkeiten", "Nummer oder Datum passt nicht zu VT_NEU", "NEU in gelb/index.html", `Version ${x.nr} vom ${x.datum}; VT_NEU hat ${vtNeu.length} Zeilen, dort steht ${vtNeu[vtNeu.length - x.nr]?.[0] || "nichts"}`, x.text);
  vtNeu.forEach(([datum, text], i) => { const nr = vtNeu.length - i; if (nr >= 27 && /English Club/.test(text) && !d.neu.some((x) => x.nr === nr)) melde("Neuigkeiten", "Zeile fehlt in NEU", "gelb/index.html", `Oben in NEU ergänzen: [${nr},'${datum}','…']`, text); });
  // 5. Sammelalben: Jedes Wort steht genau so auf einer Karte mit Beispielsatz, jedes Album hat 12 verschiedene Bilder
  for (const x of d.album) if (!x.da) melde("Sammelalbum", "Wort fehlt als Karte", "albumText in gelb/index.html, Album „" + x.album + "“", `„${x.wort}“ gibt es nicht als Karte mit Beispielsatz. Wurde die Karte umbenannt, hier genauso ändern`);
  for (const n of new Set(d.album.map((x) => x.album))) { const a = d.album.filter((x) => x.album === n); if (a.length !== 12 || new Set(a.map((x) => x.bild)).size !== 12 || new Set(a.map((x) => x.wort)).size !== 12) melde("Sammelalbum", "nicht 12 verschiedene Karten", "Album „" + n + "“", a.map((x) => x.wort + " " + x.bild).join(", ")); }
  // 6. Behobene Fehler kommen nicht zurück
  for (const e of ok.nieWieder) {
    if (typeof e.text !== "string" || e.text.trim().length < 8 || !e.anlass) { melde("Nie wieder", "Eintrag ungültig", "tests/club_geprueft.json", JSON.stringify(e)); continue; }
    const t = texte.find((x) => x[2].includes(e.text)); if (t) melde("Nie wieder", "schon behobener Fehler ist wieder da: " + e.anlass, t[0], e.text, t[2]);
  }
  for (const [l, feld] of [["texte", "text"], ["woerter", "wort"]]) for (const e of ok[l]) if (!e[feld] || !e.grund || (l === "texte" && !e.regel)) melde("Liste der geprüften Stellen", "Eintrag ohne Text, Regel oder Grund", "tests/club_geprueft.json", JSON.stringify(e));
  zahlen = { karten: d.karten.length, saetze: saetze.length, aufgaben: d.banken.reduce((n, b) => n + b.length, 0) + d.aufgaben.length, texte: new Set(texte.map((x) => x[1] + x[2])).size };
} catch (e) { console.error("Prüfung lief nicht: " + (e && e.stack || e)); await browser.close(); process.exit(2); }
await browser.close();
const funde = Object.values(listen).reduce((n, l) => n + l.length, 0), f = (n) => n.toLocaleString("de-DE");
if (args.includes("--json")) console.log(JSON.stringify({ zahlen, listen }, null, 1));
else {
  const kopf = `English Club, Inhaltsprüfung: ${f(zahlen.karten)} Karten, ${f(zahlen.saetze)} Beispielsätze, ${f(zahlen.aufgaben)} Aufgaben, ${f(zahlen.texte)} verschiedene Texte · ${funde ? f(funde) + " Funde" : "keine Funde"}`, zeilen = [];
  console.log(kopf);
  const alt = [...frei].filter((k) => !benutzt.has(k)); if (alt.length) console.log("Hinweis: " + alt.length + " geprüfte Fehlalarme treten nicht mehr auf (Text geändert), das ist kein Fehler: " + alt.slice(0, 5).join(" · "));
  for (const [k, l] of Object.entries(listen)) { console.log(`\n## ${k} (${l.length})`); for (const x of l) { const z = `${x.quelle} | ${x.regel}: ${x.hinweis}${x.text ? ` | Text: ${x.text}` : ""}`; console.log("- " + z); zeilen.push(`FEHL ${k}: ${z}`); } }
  bericht("English Club Inhalt", zeilen.length ? zeilen : ["OK " + kopf], kopf);
}
process.exit(funde ? 1 : 0);
