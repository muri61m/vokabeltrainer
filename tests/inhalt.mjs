// Vollständige Inhaltsprüfung: listet ALLE Funde des Selbsttests zum Lerninhalt, nicht nur die ersten drei je Zeile.
// Aufruf: node tests/inhalt.mjs [datei.html] [--json]   (Standard: index.html dieses Ordners)
// Rückgabe: 0 = keine Funde · 1 = Funde · 2 = Prüfung lief nicht
// Grundlage für die automatische Korrektur (siehe KORREKTUR.md).
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const file = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(ROOT, "index.html"));
const INHALT = ["Daten", "Sätze", "Grammatik", "Antworten", "Kurs", "Tutor", "Uni-Start", "Sprache"];

let out;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(() => typeof runDiagnostics === "function" && typeof vtLangResult === "function", null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  out = await page.evaluate((INHALT) => {
    const rows = runDiagnostics({ lang: "fresh" }).rows;
    const r = vtLangResult(null, "sync") || {};
    const L = (a) => (a || []).map(([regel, quelle, hinweis, text]) => ({ regel, quelle, hinweis, text: text || "" }));
    return {
      zeilen: rows.length,
      rot: rows.filter((x) => x.status === "fail").map((x) => ({ gruppe: x.grp, name: x.name, details: x.detail })),
      gelb: rows.filter((x) => x.status === "warn" && INHALT.includes(x.grp)).map((x) => ({ gruppe: x.grp, name: x.name, details: x.detail })),
      gelbTechnik: rows.filter((x) => x.status === "warn" && !INHALT.includes(x.grp)).map((x) => ({ gruppe: x.grp, name: x.name, details: x.detail })),
      listen: r.error ? { Abbruch: [{ hinweis: r.error }] } : {
        "Rechtschreibung Englisch": [...(r.en ? r.en.unknown : [])].map(([wort, quelle]) => ({ regel: "unbekanntes Wort", quelle, hinweis: wort, text: "" })),
        "Rechtschreibung Deutsch": [...(r.de ? r.de.unknown : [])].map(([wort, quelle]) => ({ regel: "unbekanntes Wort", quelle, hinweis: wort, text: "" })),
        "Grammatik Englisch": L(r.grammar),
        "Grammatik Deutsch": L(r.deGrammar),
        "Übersetzung": L(r.trans),
        "Übersetzung gehört zum Satz": L(r.lex),
        "Satzform": L(r.form),
        "Nie wieder (behobene Fehler wieder da)": (r.never || []).map(([alt, quelle, anlass]) => ({ regel: "früher behoben: " + anlass, quelle, hinweis: alt, text: alt }))
      },
      geprueft: { texte: r.texts, deutsch: r.deN, satzpaare: r.transN, ms: r.ms }
    };
  }, INHALT);
  out.skriptfehler = errors;
} catch (e) {
  console.error("Prüfung lief nicht: " + (e && e.message || e));
  await browser.close();
  process.exit(2);
}
await browser.close();

const funde = Object.values(out.listen).reduce((n, l) => n + l.length, 0);
const schlecht = out.rot.length + out.gelb.length + out.skriptfehler.length;
if (asJson) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`Inhaltsprüfung: ${out.zeilen} Selbsttest-Zeilen · ${out.geprueft.texte} Texte · ${out.geprueft.deutsch} deutsche Texte · ${out.geprueft.satzpaare} Satzpaare`);
  for (const x of out.rot) console.log(`ROT   ${x.gruppe}: ${x.name} – ${x.details}`);
  for (const x of out.gelb) console.log(`GELB  ${x.gruppe}: ${x.name} – ${x.details}`);
  for (const x of out.gelbTechnik) console.log(`Hinweis (Technik, kein Inhaltsfehler)  ${x.gruppe}: ${x.name} – ${x.details}`);
  for (const [k, l] of Object.entries(out.listen)) {
    if (!l.length) continue;
    console.log(`\n## ${k} (${l.length})`);
    for (const h of l) console.log(`- ${h.quelle} | ${h.regel}: ${h.hinweis}${h.text ? ` | Text: ${h.text}` : ""}`);
  }
  for (const e of out.skriptfehler) console.log(`SKRIPTFEHLER ${e}`);
  console.log(`\nErgebnis: ${schlecht ? `${out.rot.length} rote und ${out.gelb.length} gelbe Inhaltszeilen, ${funde} Einzelstellen in den Listen` : "keine Funde"}`);
}
process.exit(schlecht ? 1 : 0);
