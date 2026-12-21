// Tägliches Stichproben-Lektorat: gibt den Block des Tages aus, je ein Block Satzpaare (Englisch + Deutsch)
// und ein Block Wortpaare (Deutsch – Englisch). Reihum kommt so der ganze Lerninhalt dran.
// Grundlage für Schritt L in KORREKTUR.md. Das Werkzeug liest nur, es ändert nichts.
//
// Aufruf: node tools/lektorat.mjs [datei.html] [--tag JJJJ-MM-TT] [--lauf morgens|abends] [--block N] [--anzahl 150] [--json] [--uebersicht]
//   --tag        Datum des Blocks (Standard: heute, deutsche Zeit)
//   --lauf       morgens oder abends (Standard: nach der Uhrzeit, deutsche Zeit, ab 12 Uhr abends)
//   --block N    statt des Datums genau Block N nehmen (1 = erster Block), für Satz- und Wortpaare
//   --anzahl     Paare je Block (Standard 150)
//   --uebersicht nur die Zahlen ausgeben
// Welcher Block dran ist, ergibt sich aus Datum und Lauf: Es gibt zwei Läufe am Tag (morgens und abends),
// jeder Lauf hat seinen eigenen Block. Gezählt wird ab dem 22.12.2026 morgens, reihum über alle Blöcke.
// Es wird kein Zwischenstand gespeichert. Fällt ein Lauf aus, kommt sein Block im nächsten Durchgang wieder.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const datei = path.resolve(args.find((a, i) => !a.startsWith("--") && !["--tag", "--block", "--anzahl", "--lauf"].includes(args[i - 1])) || path.join(ROOT, "index.html"));
const ANZAHL = Math.max(10, Number(opt("--anzahl")) || 150);
const heute = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const TAG = opt("--tag") || heute;
const stunde = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
const LAUF = opt("--lauf") || (stunde >= 12 ? "abends" : "morgens");
if (!["morgens", "abends"].includes(LAUF)) { console.error("--lauf bitte morgens oder abends"); process.exit(2); }
if (!/^\d{4}-\d{2}-\d{2}$/.test(TAG)) { console.error("--tag bitte als JJJJ-MM-TT"); process.exit(2); }
const BLOCK = opt("--block") !== undefined ? Number(opt("--block")) : null;
if (BLOCK !== null && !(BLOCK >= 1)) { console.error("--block bitte ab 1"); process.exit(2); }

let daten;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(datei).href);
  await page.waitForFunction(() => typeof vtPairsExtra === "function" && typeof vtSenseEntries === "function" && typeof DB === "object" && typeof window.vtCourseCheck === "function", null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  daten = await page.evaluate(() => {
    const cc = window.vtCourseCheck();
    const saetze = [], schonS = new Set();
    const satz = (en, de, quelle) => {
      en = String(en || "").replace(/\s+/g, " ").trim(); de = String(de || "").replace(/\s+/g, " ").trim();
      if (!en || !de || schonS.has(en + "\u0000" + de)) return;
      schonS.add(en + "\u0000" + de); saetze.push({ en, de, quelle: String(quelle || "") });
    };
    for (const [en, de, quelle] of vtPairsExtra(cc)) satz(en, de, quelle);
    for (const [, v, id] of vtSenseEntries()) if (v && v.length >= 2) satz(v[0], v[1], "Beispielsatz zu „" + id + "“ (senseExamples)");
    for (const [k, v] of Object.entries(DB.examples || {})) if (v && v.length >= 2) satz(v[0], v[1], "Beispielsatz zu „" + k + "“ (examples)");
    const woerter = [], schonW = new Set();
    for (const r of DB.rubrics || []) for (const p of r.pairs || []) {
      const id = makePairId({ de: p[0], en: p[1] });
      if (!p[0] || !p[1] || schonW.has(id)) continue;
      schonW.add(id); woerter.push({ de: String(p[0]), en: String(p[1]), quelle: (r.title || r.id) + " (" + r.level + ", " + r.id + ")", id });
    }
    return { saetze, woerter, version: typeof vtNeuVersion === "function" ? vtNeuVersion() : null };
  });
} catch (e) {
  console.error("Lektorat-Liste konnte nicht erstellt werden: " + (e && e.message || e));
  await browser.close();
  process.exit(2);
}
await browser.close();
// Weniger als 1.000 Paare: Die Sammlung ist kaputt (zum Beispiel nach einer Änderung an der App), nicht der Lerninhalt.
if (daten.saetze.length < 1000 || daten.woerter.length < 1000) {
  console.error(`Lektorat-Liste unvollständig: ${daten.saetze.length} Satzpaare, ${daten.woerter.length} Wortpaare (erwartet je über 1.000)`);
  process.exit(2);
}

const [y, m, d] = TAG.split("-").map(Number);
const tage = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 22)) / 864e5);
const nrLauf = tage * 2 + (LAUF === "abends" ? 1 : 0);
const waehle = (liste) => {
  const n = Math.max(1, Math.ceil(liste.length / ANZAHL));
  const b = BLOCK !== null ? (BLOCK - 1) % n : ((nrLauf % n) + n) % n;
  const von = b * ANZAHL;
  return { block: b + 1, bloecke: n, von: von + 1, bis: Math.min(liste.length, von + ANZAHL), gesamt: liste.length, eintraege: liste.slice(von, von + ANZAHL).map((x, i) => ({ nr: von + i + 1, ...x })) };
};
const S = waehle(daten.saetze), W = waehle(daten.woerter);
const zahl = (n) => n.toLocaleString("de-DE");
const kopf = `Lektorat ${TAG.split("-").reverse().join(".")} ${LAUF} · App-Version ${daten.version ?? "?"} · Satzpaare Block ${S.block} von ${S.bloecke} (Nr. ${zahl(S.von)}–${zahl(S.bis)} von ${zahl(S.gesamt)}) · Wortpaare Block ${W.block} von ${W.bloecke} (Nr. ${zahl(W.von)}–${zahl(W.bis)} von ${zahl(W.gesamt)})`;

if (args.includes("--json")) console.log(JSON.stringify({ tag: TAG, lauf: LAUF, version: daten.version, satzpaare: S, wortpaare: W }, null, 1));
else if (args.includes("--uebersicht")) console.log(kopf);
else {
  console.log(kopf);
  console.log("Prüfen: Bedeutung, Wortwahl, Grammatik, Wortstellung, Rechtschreibung (Englisch britisch, Deutsch neue Rechtschreibung). Unsicher = nicht ändern (siehe KORREKTUR.md, Schritt L).\n");
  console.log(`## Satzpaare (${S.eintraege.length})`);
  for (const x of S.eintraege) console.log(`S${x.nr} [${x.quelle}]\n  EN: ${x.en}\n  DE: ${x.de}`);
  console.log(`\n## Wortpaare (${W.eintraege.length})`);
  for (const x of W.eintraege) console.log(`W${x.nr} [${x.quelle}] ${x.de} – ${x.en}`);
}
