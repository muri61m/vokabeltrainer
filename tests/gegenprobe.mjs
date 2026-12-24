// Gegenprobe: Prüft die Prüfung selbst. In echte Beispielsätze werden (nur im Speicher dieses Tests) absichtlich Fehler
// eingebaut, immer eine Fehlerart auf einmal. Danach läuft der Selbsttest der App, und es wird gezählt, wie viele der
// eingebauten Fehler er findet. Fällt eine Quote unter den Mindestwert, ist eine Prüfregel kaputt oder schwächer geworden.
// Aufruf: node tests/gegenprobe.mjs [datei.html] [--art TEXT] [--anzahl 60] [--seed 20261222] [--zeige]
// Rückgabe: 0 = alle Quoten erreicht · 1 = mindestens eine Quote unterschritten · 2 = lief nicht
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bericht } from "./bericht.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const datei = path.resolve(args.find((a, i) => !a.startsWith("--") && !["--art", "--anzahl", "--seed"].includes(args[i - 1])) || path.join(ROOT, "index.html"));
const SEED = Number(opt("--seed", 20261222)), ANZAHL = Number(opt("--anzahl", 60)), NUR = opt("--art", ""), ZEIGE = args.includes("--zeige");

// ---------- Fehlerarten: [Name, Sprache des geänderten Satzes, Änderung(en, de, zufall, tausch) → neuer Satz oder null, Mindestquote in %] ----------
// Die Mindestquoten liegen etwas unter dem gemessenen Wert. „0“ heißt: Regeln können das nicht sicher erkennen;
// die Quote wird nur angezeigt (dafür gibt es LanguageTool und das Stichproben-Lektorat).
const ersetze = (t, re, f) => { re.lastIndex = 0; const m = re.exec(t); if (!m) return null; const neu = t.slice(0, m.index) + f(m) + t.slice(m.index + m[0].length); return neu === t ? null : neu; };
const wortweise = (t, z, ok, f) => { // ein zufälliges passendes Wort ändern
  const alle = [...t.matchAll(/[A-Za-zÄÖÜäöüß]+/g)].filter((m) => ok(m[0], m.index)); if (!alle.length) return null;
  const m = alle[Math.floor(z() * alle.length)], neu = f(m[0]); return !neu || neu === m[0] ? null : t.slice(0, m.index) + neu + t.slice(m.index + m[0].length);
};
const buchstabeWeg = (w, z) => { const i = 1 + Math.floor(z() * (w.length - 2)); return w.slice(0, i) + w.slice(i + 1); };
const dreher = (w, z) => { const i = 1 + Math.floor(z() * (w.length - 3)); return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); };
const doppelt = (w, z) => { const i = 1 + Math.floor(z() * (w.length - 2)); return w.slice(0, i) + w[i] + w.slice(i); };
const AE = [["colour", "color"], ["favour", "favor"], ["neighbour", "neighbor"], ["centre", "center"], ["theatre", "theater"], ["organis", "organiz"], ["realis", "realiz"], ["travell", "travel"], ["behaviour", "behavior"], ["programme", "program"], ["apologis", "apologiz"], ["grey", "gray"], ["cancell", "cancel"], ["defence", "defense"], ["labour", "labor"], ["honour", "honor"], ["metre", "meter"], ["analys", "analyz"], ["mum", "mom"], ["recognis", "recogniz"]];
const ARTEN = [
  ["Englisch: Buchstabe fehlt", "en", (en, de, z) => wortweise(en, z, (w, i) => w.length >= 6 && /^[a-z]/.test(w), (w) => buchstabeWeg(w, z)), 80],
  ["Englisch: Buchstabendreher", "en", (en, de, z) => wortweise(en, z, (w) => w.length >= 6 && /^[a-z]/.test(w), (w) => dreher(w, z)), 85],
  ["Englisch: Buchstabe doppelt", "en", (en, de, z) => wortweise(en, z, (w) => w.length >= 6 && /^[a-z]/.test(w), (w) => doppelt(w, z)), 85],
  ["Englisch: amerikanische Schreibweise", "en", (en) => { for (const [b, a] of AE) if (new RegExp("\\b" + b).test(en)) return en.replace(b, a); return null; }, 80],
  ["Englisch: a/an vertauscht", "en", (en) => ersetze(en, /\b(a|an)\b(?= [a-z]{3,})/g, (m) => (m[1] === "a" ? "an" : "a")), 85],
  ["Englisch: he/she/it ohne -s", "en", (en) => ersetze(en, /\b(He|She|It) ([a-z]{2,}[^s\W])s\b(?! been)/g, (m) => (["i", "wa", "ha", "doe", "alway"].includes(m[2]) ? m[0] : m[1] + " " + m[2])), 75],
  ["Englisch: is/are vertauscht", "en", (en) => ersetze(en, /\b(I am|He is|She is|It is|We are|They are|You are)\b/g, (m) => ({ "I am": "I is", "He is": "He are", "She is": "She are", "It is": "It are", "We are": "We is", "They are": "They is", "You are": "You is" })[m[1]]), 85],
  ["Englisch: Einzahl/Mehrzahl beim Verb (The books is)", "en", (en) => ersetze(en, /^(The|My|Our|Her|His|Their) ([a-z]+) (is|are|was|were|has|have)\b/g, (m) => m[1] + " " + m[2] + " " + ({ is: "are", are: "is", was: "were", were: "was", has: "have", have: "has" })[m[3]]), 75],
  ["Englisch: do + Vergangenheit (didn't went)", "en", (en) => ersetze(en, /\b(didn['’]t|did not) (go|see|come|take|make|have|know|get|want|like|tell|say|find|give)\b/g, (m) => m[1] + " " + ({ go: "went", see: "saw", come: "came", take: "took", make: "made", have: "had", know: "knew", get: "got", want: "wanted", like: "liked", tell: "told", say: "said", find: "found", give: "gave" })[m[2]]), 50],
  ["Englisch: have + falsche Form (has went)", "en", (en) => ersetze(en, /\b(have|has|had) (been|gone|seen|done|taken|written|given|eaten|spoken|broken|chosen|forgotten|known)\b/g, (m) => m[1] + " " + ({ been: "was", gone: "went", seen: "saw", done: "did", taken: "took", written: "wrote", given: "gave", eaten: "ate", spoken: "spoke", broken: "broke", chosen: "chose", forgotten: "forgot", known: "knew" })[m[2]]), 70],
  ["Englisch: to nach can/must", "en", (en) => ersetze(en, /\b(can|must|should|could|will|would) (?=(be|go|see|take|make|have|help|do|get|come|call|find|use|tell|wait|pay)\b)/g, (m) => m[1] + " to "), 85],
  ["Englisch: Wort doppelt", "en", (en, de, z) => wortweise(en, z, (w, i) => i > 0 && w.length >= 2 && !/^(had|that)$/.test(w), (w) => w + " " + w), 85],
  ["Englisch: Wort fehlt (the/a/to)", "en", (en) => ersetze(en, / (the|a|to) /g, () => " "), 0],
  ["Englisch: their/there, your/you're, its/it's", "en", (en) => ersetze(en, /\b(their|your|its|there|then|than)\b/g, (m) => ({ their: "there", your: "you're", its: "it's", there: "their", then: "than", than: "then" })[m[1]]), 65],
  ["Englisch: Satzzeichen am Ende fehlt", "en", (en) => ersetze(en, /[.?!]$/g, () => ""), 85],
  ["Englisch: Satzanfang klein", "en", (en) => ersetze(en, /^[A-HJ-Z][a-z]/g, (m) => m[0].toLowerCase()), 85],
  ["Englisch: Leerzeichen vor Satzzeichen", "en", (en) => ersetze(en, /[.,?!]/g, (m) => " " + m[0]), 85],
  ["Deutsch: Buchstabe fehlt", "de", (en, de, z) => wortweise(de, z, (w) => w.length >= 6, (w) => buchstabeWeg(w, z)), 80],
  ["Deutsch: Buchstabendreher", "de", (en, de, z) => wortweise(de, z, (w) => w.length >= 6, (w) => dreher(w, z)), 85],
  ["Deutsch: Nomen klein", "de", (en, de, z) => wortweise(de, z, (w, i) => i > 0 && w.length >= 4 && /^[A-ZÄÖÜ]/.test(w), (w) => w[0].toLowerCase() + w.slice(1)), 80],
  ["Deutsch: Umlaut vergessen (fur statt für)", "de", (en, de, z) => wortweise(de, z, (w) => /[äöü]/.test(w), (w) => w.replace(/[äöü]/, (c) => ({ ä: "a", ö: "o", ü: "u" })[c])), 75],
  ["Deutsch: ß/ss vertauscht", "de", (en, de, z) => wortweise(de, z, (w) => /ß|[aeiou]ss/.test(w), (w) => (w.includes("ß") ? w.replace("ß", "ss") : w.replace("ss", "ß"))), 85],
  ["Deutsch: falscher Artikel (der/die/das)", "de", (en, de, z) => ersetze(de, /\b(Der|Die|Das|der|die|das|ein|eine|einen) (?=[A-ZÄÖÜ])/g, (m) => ({ Der: "Die", Die: "Das", Das: "Der", der: "das", die: "das", das: "die", ein: "eine", eine: "ein", einen: "eine" })[m[1]] + " "), 75],
  ["Deutsch: falscher Fall (mit der/mit den …)", "de", (en, de) => ersetze(de, /\b(mit|nach|bei|von|zu|aus) (dem|der|einem|einer|meinem|meiner) (?=[A-ZÄÖÜ])/g, (m) => m[1] + " " + ({ dem: "den", der: "die", einem: "einen", einer: "eine", meinem: "meinen", meiner: "meine" })[m[2]] + " "), 80],
  ["Deutsch: dass/das vertauscht", "de", (en, de) => ersetze(de, /, (dass|das) /g, (m) => (m[1] === "dass" ? ", das " : ", dass ")), 75],
  ["Deutsch: Komma vor dass/weil/wenn fehlt", "de", (en, de) => ersetze(de, /, (?=(dass|weil|wenn|ob|damit|obwohl|bevor|nachdem) )/g, () => " "), 80],
  ["Deutsch: falsche Verbform (ich ist, er gehe)", "de", (en, de) => ersetze(de, /\b(ich|du|er|sie|es|wir|Ich|Du|Er|Es|Wir) (bin|bist|ist|sind|habe|hast|hat|haben|kann|kannst|können|muss|musst|müssen|will|willst|wollen)\b/g, (m) => m[1] + " " + ({ bin: "ist", bist: "ist", ist: "sind", sind: "ist", habe: "hat", hast: "hat", hat: "haben", haben: "hat", kann: "können", kannst: "kann", können: "kann", muss: "müssen", musst: "muss", müssen: "muss", will: "wollen", willst: "will", wollen: "will" })[m[2]]), 70],
  ["Deutsch: Einzahl/Mehrzahl beim Verb (Der Ball sind)", "de", (en, de) => ersetze(de, /^(Der|Die|Das) ([A-ZÄÖÜ][a-zäöüß]+) (ist|sind|hat|haben|war|waren|wird|werden|kann|können|muss|müssen)\b/g, (m) => m[1] + " " + m[2] + " " + ({ ist: "sind", sind: "ist", hat: "haben", haben: "hat", war: "waren", waren: "war", wird: "werden", werden: "wird", kann: "können", können: "kann", muss: "müssen", müssen: "muss" })[m[3]]), 80],
  ["Deutsch: Wort doppelt", "de", (en, de, z) => wortweise(de, z, (w, i) => i > 0 && w.length >= 3 && !/^(sie|die|der|das)$/i.test(w), (w) => w + " " + w), 85],
  ["Deutsch: Satzzeichen am Ende fehlt", "de", (en, de) => ersetze(de, /[.?!]$/g, () => ""), 85],
  ["Deutsch: Satzanfang klein", "de", (en, de) => ersetze(de, /^[A-ZÄÖÜ][a-zäöüß]/g, (m) => m[0].toLowerCase()), 85],
  ["Übersetzung: Zahl geändert", "de", (en, de) => ersetze(de, /\b\d+\b/g, (m) => String(Number(m[0]) + 1)), 85],
  ["Übersetzung: Zahlwort geändert", "de", (en, de) => ersetze(de, /\b(zwei|drei|vier|fünf|sechs|sieben|zehn)\b/g, (m) => ({ zwei: "drei", drei: "vier", vier: "fünf", fünf: "sechs", sechs: "sieben", sieben: "zehn", zehn: "zwei" })[m[1]]), 75],
  ["Übersetzung: Verneinung fehlt", "de", (en, de) => (ersetze(de, / nicht(?=[ .,?!])/g, () => "") || ersetze(de, /\bkein(e|en|em|er)?\b/g, (m) => "ein" + (m[1] || ""))), 80],
  ["Übersetzung: Frage als Aussage", "de", (en, de) => ersetze(de, /\?$/g, () => "."), 85],
  ["Übersetzung: gehört zu einem anderen Satz", "de", (en, de, z, tausch) => tausch(), 75],
  ["Übersetzung: ein anderes Nomen", "de", (en, de, z, tausch, nomen) => wortweise(de, z, (w, i) => i > 0 && w.length >= 4 && /^[A-ZÄÖÜ]/.test(w), () => nomen()), 80],
];

const zufall = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Die Selbsttest-Zeilen nennen nur die ersten Fundstellen. Für die Zählung werden sie hier (nur im Test) vollständig ausgegeben.
let html = fs.readFileSync(datei, "utf8"), offen = 0;
html = html.replace(/\b(deHits|spaceHits|aeEx|aeHits|exNoTarget|exNoTrans|sentFalse)\.slice\(0, \d+\)/g, (m, n) => { offen++; return n; });
if (offen < 6) { console.error("Gegenprobe lief nicht: Aufbau des Selbsttests hat sich geändert (nur " + offen + " Listen gefunden)"); process.exit(2); }

const browser = await chromium.launch();
const ergebnis = []; let grund = null;
try {
  const page = await browser.newPage(); const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.route("http://gegenprobe.test/**", (r) => r.request().url().includes("/index.html") ? r.fulfill({ contentType: "text/html; charset=utf-8", body: html }) : r.fulfill({ status: 404, body: "" }));
  await page.goto("http://gegenprobe.test/index.html?direkt");
  await page.waitForFunction(() => typeof runDiagnostics === "function" && typeof vtLangResult === "function" && typeof window.vtCourseCheck === "function", null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const saetze = await page.evaluate(() => Object.entries(DB.examples).filter(([, v]) => Array.isArray(v) && v[0] && v[1]).map(([k, v]) => [k, v[0], v[1]]));
  const nomen = await page.evaluate(() => ALL.map((p) => /^(?:der|die|das) (\p{Lu}\p{L}{3,})$/u.exec(p.de)).filter(Boolean).map((m) => m[1]));
  // Ein Durchlauf: geänderte Sätze einsetzen, Selbsttest rechnen, Funde je Satz zuordnen, zurücksetzen
  const lauf = (liste) => page.evaluate((liste) => {
    const alt = new Map();
    for (const [k, i, neu] of liste) { alt.set(k, DB.examples[k].slice()); DB.examples[k] = DB.examples[k].slice(); DB.examples[k][i] = neu; }
    const rows = runDiagnostics({ lang: "fresh" }).rows, r = vtLangResult(null, "sync") || {};
    const text = [...(r.grammar || []), ...(r.deGrammar || []), ...(r.trans || []), ...(r.lex || []), ...(r.form || [])].map((x) => x[1] + "\u0001" + (x[3] || "") + "\u0001" + x[2]);
    const woerter = [new Set((r.en ? [...r.en.unknown.keys()] : [])), new Set((r.de ? [...r.de.unknown.keys()] : []))];
    const zeilen = rows.filter((x) => x.status === "warn" || x.status === "fail");
    // Listenzeilen nennen die Fundstelle als „Satz zu WORT: …“, „Satz zu WORT“ oder nur „WORT“
    const roh = zeilen.map((x) => x.detail).join("; "), stellen = new Set(), wortzeilen = new Set();
    for (const x of zeilen) for (const s of x.detail.replace(/^\d+ (?:zu prüfen|ohne Übersetzung): /, "").split(/; |, /)) { stellen.add(s.split(": ")[0]); if (/Zielwort|Übersetzung vorhanden/.test(x.name)) wortzeilen.add(s); }
    const treffer = liste.map(([k, i, neu]) => {
      const q = "Beispielsatz zu „" + k + "“";
      return text.some((t) => t.includes(neu) || t.startsWith(q + "\u0001")) || roh.includes(neu) || stellen.has("Satz zu " + k) || wortzeilen.has(k)
        || vtTokens(neu, i ? "de" : "en").some((w) => woerter[i].has(w) && !vtTokens(alt.get(k)[i], i ? "de" : "en").includes(w));
    });
    for (const [k, v] of alt) DB.examples[k] = v;
    return { treffer, n: zeilen.filter((x) => x.grp !== "Technik").length };
  }, liste);
  grund = await lauf([]);
  if (grund.n) { console.log(`Hinweis: Schon ohne eingebaute Fehler sind ${grund.n} Inhaltszeilen gelb oder rot.`); }
  for (const [name, sprache, f, min] of ARTEN) {
    if (NUR && !name.includes(NUR)) continue;
    const z = zufall(SEED), i = sprache === "de" ? 1 : 0, liste = [];
    const misch = saetze.map((s) => [z(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    for (let n = 0; n < misch.length && liste.length < ANZAHL; n++) {
      const [k, en, de] = misch[n];
      const neu = f(en, de, z, () => { const a = misch[(n + 1 + Math.floor(z() * (misch.length - 2))) % misch.length][2]; return a; }, () => nomen[Math.floor(z() * nomen.length)]);
      if (neu && neu !== (i ? de : en)) liste.push([k, i, neu, i ? de : en, i ? en : de]);
    }
    const r = await lauf(liste.map((x) => x.slice(0, 3)));
    const gefunden = r.treffer.filter(Boolean).length, quote = liste.length ? Math.round((100 * gefunden) / liste.length) : 0;
    ergebnis.push({ name, n: liste.length, gefunden, quote, min, ok: liste.length > 0 && quote >= min });
    console.log(`${quote >= min && liste.length ? "OK   " : "FEHL "} ${name}: ${gefunden} von ${liste.length} gefunden (${quote} %${min ? `, mindestens ${min} %` : ", nur Anzeige"})`);
    if (ZEIGE) liste.forEach((x, j) => { if (!r.treffer[j]) console.log(`        nicht gefunden: „${x[2]}“   (richtig: „${x[3]}“ · ${x[4]})`); });
  }
  const danach = await lauf([]);
  if (danach.n !== grund.n) throw new Error("Nach der Gegenprobe ist der Selbsttest nicht wieder wie vorher (" + grund.n + " → " + danach.n + ")");
  if (fehler.length) throw new Error("Skriptfehler: " + fehler.join(" | ").slice(0, 300));
} catch (e) {
  console.error("Gegenprobe lief nicht: " + ((e && e.message) || e)); await browser.close(); process.exit(2);
}
await browser.close();
const schlecht = ergebnis.filter((e) => !e.ok);
const ges = ergebnis.reduce((a, e) => [a[0] + e.gefunden, a[1] + e.n], [0, 0]);
const satz = `${ergebnis.length} Fehlerarten, ${ges[0]} von ${ges[1]} eingebauten Fehlern gefunden (${Math.round((100 * ges[0]) / ges[1])} %), ${schlecht.length} FEHL`;
console.log("\nErgebnis: " + satz);
bericht("Gegenprobe", ergebnis.map((e) => `${!e.ok ? "FEHL" : e.min ? "OK" : "INFO"} ${e.name}: ${e.gefunden} von ${e.n} gefunden (${e.quote} %, mindestens ${e.min} %)`), satz);
process.exit(schlecht.length ? 1 : 0);
