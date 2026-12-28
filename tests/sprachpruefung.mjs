// Zweite, unabhängige Sprachprüfung mit LanguageTool (läuft nur auf GitHub, siehe .github/workflows/sprachpruefung.yml).
// Holt alle Lerntexte aus der App (dieselbe Sammlung wie der Selbsttest), schickt sie an einen LanguageTool-Server
// auf demselben Prüfrechner (nichts verlässt den Rechner) und vergleicht die Funde mit der Liste bekannter Fehlalarme.
//
// Aufruf: node tests/sprachpruefung.mjs [datei.html] [--server http://127.0.0.1:8081] [--nur-texte]
//   --nur-texte  nur die Texte zählen, LanguageTool nicht fragen
//   --club       statt der Texte des VokabelTrainers die des English Club (gelb/index.html) prüfen: Karten, Beispielsätze,
//                Lesetexte, Verben und eine feste Auswahl der Grammatikaufgaben mit eingesetzter Lösung, in der jedes Wort und
//                jeder Bauplan vorkommt (tests/club_texte.mjs). Gemischte Texte (Deutsch mit englischen Wörtern) prüft club_inhalt.mjs.
//                Eigene Fehlalarm-Liste tests/sprachpruefung_club_bekannt.json, Ergebnis in ergebnis/sprachpruefung_club*
//   --hafen      alle Texte von Harbour Street (hafen/index.html); Fehlalarm-Liste tests/sprachpruefung_hafen_bekannt.json
// Ergebnis:  ergebnis/sprachpruefung.md (Liste der neuen Funde für die Meldung unter „Issues“)
//            ergebnis/sprachpruefung_alle.json (alle Funde, auch die bekannten)
// Rückgabe: 0 = keine neuen Funde · 1 = neue Funde · 2 = Prüfung lief nicht
// Bekannte Fehlalarme und abgeschaltete Regeln: tests/sprachpruefung_bekannt.json (siehe KORREKTUR.md).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { clubTexte, aufgabenAuswahl, satzMitLoesung } from "./club_texte.mjs";
import { hafen, ohneFarbe } from "./hafen_logik.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const HAFEN = args.includes("--hafen"), CLUB = args.includes("--club") || HAFEN; // eigene Fehlalarm-Liste und eigene Meldung
const APP = HAFEN ? "Harbour Street" : "English Club", ORT = HAFEN ? "hafen" : "gelb";
const datei = path.resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--server") || path.join(ROOT, CLUB ? ORT + "/index.html" : "index.html"));
const SERVER = (opt("--server") || process.env.LT_SERVER || "http://127.0.0.1:8081").replace(/\/$/, "");
const NUR_TEXTE = args.includes("--nur-texte");
const AUS = path.join(ROOT, "ergebnis");
const BEKANNT_DATEI = path.join(ROOT, "tests", "sprachpruefung_bekannt.json"), CLUB_BEKANNT = path.join(ROOT, "tests", HAFEN ? "sprachpruefung_hafen_bekannt.json" : "sprachpruefung_club_bekannt.json");
const ERGEBNIS = HAFEN ? "sprachpruefung_hafen" : CLUB ? "sprachpruefung_club" : "sprachpruefung";
const SPRACHE = { en: "en-GB", de: "de-DE" };

const fehler = (text) => { console.error("Sprachprüfung lief nicht: " + text); process.exit(2); };

// 1. Lerntexte aus der App holen
let texte, version;
const browser = await chromium.launch();
if (HAFEN) try {
  const h = hafen(datei), nr = (l, s) => `Harbour Street, Lektion ${l.n}, ${s}`, sauber = (t) => t.replace(/<\/?b>/g, ""), satz = (t) => /[.!?…][”“’"]?$/.test(t); texte = []; version = `Harbour Street ${h.VERSION}`;
  const neu = (l, s, lang, t, ganz = satz(t)) => texte.push([nr(l, s), lang, t, ganz]), regel = (l, s, t) => /[„“]/.test(t) || neu(l, s, "de", t); // Erklärungen mit englischen Beispielen („don’t“) sind gemischt, die liest das Lektorat
  for (const l of h.LEKTIONEN) {
    neu(l, "Titel", "en", l.t, false); neu(l, "Thema", "de", l.d, false); neu(l, "Einleitung", "de", l.s.o); l.k.forEach((t) => neu(l, "Ziel", "de", t)); l.g.r.forEach((t) => /<b>/.test(t) || regel(l, "Regel", t)); l.s.z.forEach(([, en, de]) => { neu(l, "Szene", "en", en); neu(l, "Szene", "de", de); }); l.s.f.forEach((f) => f.forEach((t) => neu(l, "Frage", "de", t)));
    l.w.forEach((w) => { neu(l, "Wort", "en", w[0], false); neu(l, "Wort", "de", w[1], false); neu(l, "Beispielsatz", "en", w[2]); neu(l, "Beispielsatz", "de", w[3]); }); l.g.b.forEach(([en, de]) => { neu(l, "Beispiel", "en", ohneFarbe(en)); neu(l, "Beispiel", "de", de); }); l.g.x.forEach(([, en, de]) => { neu(l, "Falle", "en", en); regel(l, "Falle", de); });
    l.l.forEach((q) => { neu(l, "Lücke", "en", h.mitLuecke(q)); regel(l, "Lücke", q[4]); neu(l, "Lücke", "de", q[5]); }); l.b.forEach((b) => { neu(l, "Satz", "de", b[0]); b.slice(1).forEach((t) => neu(l, "Satz", "en", t)); }); l.a.forEach((a) => { neu(l, "Antwort", "en", a[0]); neu(l, "Antwort", "de", a[1]); neu(l, "Antwort", "en", a[2]); regel(l, "Antwort", a[5]); });
  }
} catch (e) {
  await browser.close();
  fehler(e && e.message || String(e));
}
else if (CLUB) try {
  const d = await clubTexte(browser, datei), q = (s) => "English Club, " + s, ganz = (s) => /[.!?…][”“’"]?$/.test(s);
  texte = d.karten.flatMap((k) => [[q("Karte „" + k.wort + "“"), "en", k.wort, false], [q("Karte „" + k.wort + "“"), "de", k.de, false], [q("Karte „" + k.wort + "“"), "en", k.satzEn, true], [q("Karte „" + k.wort + "“"), "de", k.satzDe, true]]);
  for (const x of aufgabenAuswahl(d)) if (x.thema !== 7) { const s = satzMitLoesung(x); texte.push([q("Grammatik " + x.thema + " „" + x.titel + "“"), "en", s, ganz(s)]); } // Thema 7: Lösung ist „bleibt“ oder „kann weg“
  for (const x of d.texte) if (x.lang !== "mix") texte.push([q(x.quelle), x.lang, x.text, x.lang === "en" && !x.wort]); // Einzelwörter (Lautpaare) sind keine Sätze
  for (const v of d.verben) texte.push([q("Verb „" + v.grund + "“"), "de", v.de, false]);
  version = "English Club";
} catch (e) {
  await browser.close();
  fehler(e && e.message || String(e));
}
else try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(datei).href);
  await page.waitForFunction(() => typeof vtContentTexts === "function" && typeof window.vtCourseCheck === "function", null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  ({ texte, version } = await page.evaluate(() => ({
    texte: vtContentTexts(window.vtCourseCheck()),
    version: typeof vtNeuVersion === "function" ? vtNeuVersion() : null
  })));
} catch (e) {
  await browser.close();
  fehler(e && e.message || String(e));
}
await browser.close();

// Gleiche Texte nur einmal prüfen; die erste Fundstelle wird genannt, die Zahl der weiteren mitgezählt.
const eintraege = new Map();
for (const [quelle, lang, roh, satz] of texte) {
  const text = String(roh).replace(/\s+/g, " ").trim();
  if (!text || !SPRACHE[lang]) continue;
  const k = lang + "\u0000" + text;
  const e = eintraege.get(k);
  if (e) { e.weitere++; e.satz = e.satz || satz; continue; }
  eintraege.set(k, { lang, text, quelle, satz: !!satz, weitere: 0 });
}
const liste = [...eintraege.values()];
const zahl = (n) => n.toLocaleString("de-DE");
const anzahl = { en: liste.filter((x) => x.lang === "en").length, de: liste.filter((x) => x.lang === "de").length };
console.log(`Sprachprüfung (LanguageTool) · App-Version ${version ?? "?"} · ${zahl(texte.length)} Lerntexte, davon verschieden: Englisch ${zahl(anzahl.en)}, Deutsch ${zahl(anzahl.de)}`);
const MINDEST = HAFEN ? 2000 : CLUB ? 8000 : 3000;
if (anzahl.en < MINDEST || anzahl.de < MINDEST) fehler(`zu wenige Texte gefunden (Englisch ${anzahl.en}, Deutsch ${anzahl.de}); die Sammlung in der App ist vermutlich kaputt`);
if (NUR_TEXTE) process.exit(0);

// 2. Einstellungen und bekannte Fehlalarme
let cfg;
try { cfg = JSON.parse(fs.readFileSync(BEKANNT_DATEI, "utf8")); } catch (e) { fehler("tests/sprachpruefung_bekannt.json nicht lesbar: " + e.message); }
const aus = cfg.abgeschaltet || {};
if (CLUB) try { ({ bekannt: cfg.bekannt, namen: cfg.namen } = JSON.parse(fs.readFileSync(CLUB_BEKANNT, "utf8"))); } catch (e) { fehler(path.basename(CLUB_BEKANNT) + " nicht lesbar: " + e.message); }
const schluessel = (f) => [f.sprache, f.regel, f.text, f.stelle].join("\u0000");
const bekannt = new Map((cfg.bekannt || []).map((b) => [schluessel(b), b]));
// „namen“: Eigennamen der App (z. B. „HUD“), die das Wörterbuch nicht kennt. Gilt nur für die Rechtschreibregel und genau dieses Wort, alle anderen Regeln prüfen den Text weiter
const istName = (f) => f.regel === "GERMAN_SPELLER_RULE" && Object.hasOwn(cfg.namen || {}, f.stelle);

// 3. LanguageTool fragen: Texte als Absätze bündeln, Fundstellen danach dem einzelnen Text zuordnen
async function frage(lang, teil) {
  const body = new URLSearchParams({ language: SPRACHE[lang], text: teil.text });
  const kat = (aus.kategorien || {})[lang] || [], reg = (aus.regeln || {})[lang] || [];
  if (kat.length) body.set("disabledCategories", kat.join(","));
  if (reg.length) body.set("disabledRules", reg.join(","));
  for (let versuch = 1; ; versuch++) {
    try {
      const r = await fetch(SERVER + "/v2/check", { method: "POST", body });
      if (!r.ok) throw new Error("HTTP " + r.status + " " + (await r.text()).slice(0, 200));
      return (await r.json()).matches || [];
    } catch (e) {
      if (versuch >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 3000 * versuch));
    }
  }
}
const funde = [];
const t0 = Date.now();
for (const lang of ["en", "de"]) {
  const teile = [];
  let akt = null;
  for (const e of liste.filter((x) => x.lang === lang)) {
    if (!akt || akt.text.length > 12000) teile.push(akt = { text: "", stuecke: [] });
    if (akt.text) akt.text += "\n\n";
    akt.stuecke.push({ von: akt.text.length, e });
    akt.text += e.text;
  }
  let naechster = 0;
  const arbeiter = async () => {
    while (naechster < teile.length) {
      const teil = teile[naechster++];
      let matches;
      try { matches = await frage(lang, teil); } catch (e) { fehler("LanguageTool antwortet nicht: " + (e && e.message || e)); }
      for (const m of matches) {
        let s = null;
        for (const x of teil.stuecke) if (x.von <= m.offset) s = x; else break;
        if (!s || m.offset + m.length > s.von + s.e.text.length) continue; // Fund über die Textgrenze hinweg: kein Fehler im Text selbst
        const regel = m.rule && m.rule.id || "?", kategorie = m.rule && m.rule.category && m.rule.category.id || "?";
        // Satzregeln gelten nicht für Wörter, Wortgruppen und Tabellenzeilen („do did done“)
        if (!s.e.satz && ((aus.nurSaetze || []).includes(regel) || (aus.nurSaetzeKategorien || []).includes(kategorie))) continue;
        // Lückensätze („Never before ___ I seen …“): Grammatik lässt sich erst mit der Lösung prüfen
        if (s.e.text.includes("___") && (aus.lueckenKategorien || []).includes(kategorie)) continue;
        funde.push({
          sprache: lang, regel, kategorie,
          text: s.e.text, stelle: s.e.text.substr(m.offset - s.von, m.length),
          hinweis: m.message || "", vorschlag: (m.replacements || []).slice(0, 3).map((r) => r.value),
          quelle: s.e.quelle, weitere: s.e.weitere
        });
      }
    }
  };
  await Promise.all([arbeiter(), arbeiter(), arbeiter(), arbeiter()]);
}
const sek = Math.round((Date.now() - t0) / 1000);

// 4. Abgleich mit den bekannten Fehlalarmen
funde.sort((a, b) => (a.sprache + a.regel + a.text).localeCompare(b.sprache + b.regel + b.text));
const neu = funde.filter((f) => !bekannt.has(schluessel(f)) && !istName(f));
const gefunden = new Set(funde.map(schluessel));
const erledigt = [...bekannt.values()].filter((b) => !gefunden.has(schluessel(b)));
fs.mkdirSync(AUS, { recursive: true });
fs.writeFileSync(path.join(AUS, ERGEBNIS + "_alle.json"), JSON.stringify({ version, funde }, null, 1));

const nachRegel = {};
for (const f of funde) nachRegel[f.sprache + " " + f.regel] = (nachRegel[f.sprache + " " + f.regel] || 0) + 1;
console.log(`LanguageTool: ${zahl(funde.length)} Funde in ${sek} s, davon bekannt (geprüft, kein Fehler) ${zahl(funde.length - neu.length)}, neu ${zahl(neu.length)}`);
if (erledigt.length) console.log(`Hinweis: ${erledigt.length} Einträge der Fehlalarm-Liste treten nicht mehr auf (Text geändert); sie können bei Gelegenheit entfernt werden.`);
for (const [k, n] of Object.entries(nachRegel).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`  ${String(n).padStart(5)}  ${k}`);

const md = [];
md.push(`LanguageTool ${cfg.languagetool || ""} hat in ${HAFEN ? "den Texten von Harbour Street" : CLUB ? "den Texten des English Club" : `den Lerntexten (App-Version ${version ?? "?"})`} **${neu.length} neue Hinweise** gefunden.`);
md.push("", `Geprüft: Englisch ${zahl(anzahl.en)} und Deutsch ${zahl(anzahl.de)} verschiedene Texte in ${sek} s. Bekannte, von Hand geprüfte Fehlalarme: ${zahl(funde.length - neu.length)}.`);
if (neu.length && CLUB) md.push("", "Jeden Hinweis nach KORREKTUR.md („" + APP + "“) prüfen: echter Fehler → in `" + ORT + "/index.html` berichtigen. Kein Fehler → den Eintrag am Zeilenende mit kurzem Grund in `tests/" + path.basename(CLUB_BEKANNT) + "` aufnehmen.", "");
else if (neu.length) md.push("", "Jeden Hinweis nach KORREKTUR.md prüfen: echter Fehler → korrigieren (mit Begründung). Kein Fehler → den Eintrag unter „Fehlalarm-Eintrag“ mit kurzem Grund in `tests/sprachpruefung_bekannt.json` unter `bekannt` aufnehmen.", "");
if (CLUB) neu.slice(0, 150).forEach((f, i) => md.push(`${i + 1}. ${f.quelle.replace(APP + ", ", "")} · ${f.sprache} ${f.regel} · Stelle „${f.stelle}“ in „${f.text}“ · ${f.hinweis}${f.vorschlag.length ? " → " + f.vorschlag.join(" / ") : ""} · \`${JSON.stringify({ sprache: f.sprache, regel: f.regel, text: f.text, stelle: f.stelle, grund: "…" })}\``));
else neu.slice(0, 120).forEach((f, i) => {
  md.push(`### ${i + 1}. ${f.sprache === "en" ? "Englisch" : "Deutsch"} · ${f.regel} (${f.kategorie})`);
  md.push(`- Quelle: ${f.quelle}${f.weitere ? ` (und ${f.weitere} weitere Stellen mit demselben Text)` : ""}`);
  md.push(`- Text: „${f.text}“`);
  md.push(`- Stelle: „${f.stelle}“ · Hinweis: ${f.hinweis}${f.vorschlag.length ? ` · Vorschlag: ${f.vorschlag.map((v) => `„${v}“`).join(", ")}` : ""}`);
  md.push("- Fehlalarm-Eintrag: `" + JSON.stringify({ sprache: f.sprache, regel: f.regel, text: f.text, stelle: f.stelle, grund: "…" }) + "`", "");
});
if (neu.length > (CLUB ? 150 : 120)) md.push(`… und ${neu.length - (CLUB ? 150 : 120)} weitere (sie erscheinen, sobald die ersten erledigt sind).`);
fs.writeFileSync(path.join(AUS, ERGEBNIS + ".md"), md.join("\n") + "\n");
if (neu.length) {
  console.log("\nNeue Hinweise:");
  for (const f of neu.slice(0, 300)) console.log(`- [${f.sprache}] ${f.regel}: „${f.stelle}“ in „${f.text}“ – ${f.hinweis}`);
}
process.exit(neu.length ? 1 : 0);
