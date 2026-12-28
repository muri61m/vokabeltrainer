// Stichproben-Lektorat: gibt den Block des Laufs aus, je ein Block Satzpaare (Englisch + Deutsch), Wortpaare
// (Deutsch – Englisch), Übungsaufgaben mit Lösung und Erklärungen. Reihum kommt so der Lerninhalt dran.
// Grammatikaufgaben: Viele sind nach demselben Muster gebaut (gleiche Lektion, gleiche Lösung, gleiche falsche
// Antworten). Je Durchgang kommt aus jedem Muster eine Aufgabe dran, im nächsten Durchgang eine andere.
// Grundlage für Schritt L in KORREKTUR.md. Das Werkzeug liest nur, es ändert nichts.
//
// Aufruf: node tools/lektorat.mjs [datei.html] [--tag JJJJ-MM-TT] [--lauf morgens|abends] [--block N] [--anzahl 150] [--json] [--uebersicht] [--club | --hafen]
//   --tag        Datum des Blocks (Standard: heute, deutsche Zeit)
//   --lauf       morgens oder abends (Standard: nach der Uhrzeit, deutsche Zeit, ab 12 Uhr abends)
//   --block N    statt des Datums genau Block N nehmen (1 = erster Block), für alle vier Listen
//   --anzahl     Paare und Aufgaben je Block (Standard 150); Erklärungen: rund 8.000 Zeichen je Block
//   --uebersicht nur die Zahlen ausgeben
//   --club       statt des VokabelTrainers den English Club (gelb/index.html): je Lauf 120 Karten mit Beispielsatz, 80 Aufgaben und
//                rund 4.000 Zeichen Texte
//   --hafen      statt des VokabelTrainers Harbour Street (hafen/index.html): je Lauf vier ganze Lektionen, nach sechs Tagen ist alles einmal dran
// Welcher Block dran ist, ergibt sich aus Datum und Lauf: Es gibt zwei Läufe am Tag (morgens und abends),
// jeder Lauf hat seinen eigenen Block. Gezählt wird ab dem 22.12.2026 morgens, reihum über alle Blöcke.
// Es wird kein Zwischenstand gespeichert. Fällt ein Lauf aus, kommt sein Block im nächsten Durchgang wieder.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { clubTexte, aufgabenAuswahl } from "../tests/club_texte.mjs";
import { hafen, ohneFarbe } from "../tests/hafen_logik.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const CLUB = args.includes("--club"), KARTEN = 120, AUFGABEN = 80;
const datei = path.resolve(args.find((a, i) => !a.startsWith("--") && !["--tag", "--block", "--anzahl", "--lauf"].includes(args[i - 1])) || path.join(ROOT, CLUB ? "gelb/index.html" : "index.html"));
const ANZAHL = Math.max(10, Number(opt("--anzahl")) || 150);
const heute = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const TAG = opt("--tag") || heute;
const stunde = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
const LAUF = opt("--lauf") || (stunde >= 12 ? "abends" : "morgens");
if (!["morgens", "abends"].includes(LAUF)) { console.error("--lauf bitte morgens oder abends"); process.exit(2); }
if (!/^\d{4}-\d{2}-\d{2}$/.test(TAG)) { console.error("--tag bitte als JJJJ-MM-TT"); process.exit(2); }
const BLOCK = opt("--block") !== undefined ? Number(opt("--block")) : null;
if (BLOCK !== null && !(BLOCK >= 1)) { console.error("--block bitte ab 1"); process.exit(2); }

const [y, m, d] = TAG.split("-").map(Number);
const tage = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 22)) / 864e5);
const nrLauf = tage * 2 + (LAUF === "abends" ? 1 : 0);
const waehle = (liste, anzahl = ANZAHL, lauf = nrLauf) => {
  const n = Math.max(1, Math.ceil(liste.length / anzahl));
  const b = BLOCK !== null ? (BLOCK - 1) % n : ((lauf % n) + n) % n;
  const von = b * anzahl;
  return { block: b + 1, bloecke: n, von: von + 1, bis: Math.min(liste.length, von + anzahl), gesamt: liste.length, eintraege: liste.slice(von, von + anzahl).map((x, i) => ({ nr: von + i + 1, ...x })) };
};
// Erklärungen sind sehr verschieden lang: Blöcke nach Textmenge statt nach Anzahl
const textBloecke = (liste, zeichen) => {
  const bl = [[]];
  let menge = 0;
  liste.forEach((x, i) => {
    if (menge && menge + x.text.length > zeichen) { bl.push([]); menge = 0; }
    bl[bl.length - 1].push({ nr: i + 1, ...x }); menge += x.text.length;
  });
  const nr = BLOCK !== null ? (BLOCK - 1) % bl.length : ((nrLauf % bl.length) + bl.length) % bl.length;
  return { block: nr + 1, bloecke: bl.length, von: bl[nr][0].nr, bis: bl[nr].at(-1).nr, gesamt: liste.length, eintraege: bl[nr] };
};
const zahl = (n) => n.toLocaleString("de-DE");
const stand = (name, b) => `${name} Block ${b.block} von ${b.bloecke} (Nr. ${zahl(b.von)}–${zahl(b.bis)} von ${zahl(b.gesamt)})`;

// Harbour Street: vier ganze Lektionen, damit Szene, Wörter, Regel und Aufgaben im Zusammenhang zu lesen sind
if (args.includes("--hafen")) {
  try {
    const { LEKTIONEN, mitLuecke } = hafen(), B = waehle(LEKTIONEN.map((l) => ({ l })), 4);
    console.log(`Lektorat Harbour Street ${TAG.split("-").reverse().join(".")} ${LAUF} · Block ${B.block} von ${B.bloecke} (Lektion ${B.von}–${B.bis} von ${B.gesamt})`);
    if (args.includes("--json")) console.log(JSON.stringify(B, null, 1));
    else if (!args.includes("--uebersicht")) {
      console.log("Prüfen wie beim VokabelTrainer. Unsicher = nicht ändern (siehe KORREKTUR.md, „Harbour Street“ und Schritt L).");
      for (const { l } of B.eintraege) {
        console.log(`\n## Lektion ${l.n} (${l.lv}) ${l.t} – ${l.d}\nZiele: ${l.k.join(" | ")}\nSzene: ${l.s.o}`); l.s.z.forEach(([w, en, de]) => console.log(`  ${w}: ${en}\n    DE: ${de}`)); l.s.f.forEach((f) => console.log(`  FRAGE: ${f[0]} LÖSUNG: ${f[1]} FALSCH: ${f[2]} | ${f[3]}`));
        console.log("Wörter:"); l.w.forEach((w) => console.log(`  ${w[0]} – ${w[1]}\n    EN: ${w[2]}\n    DE: ${w[3]}`)); console.log(`Regel: ${l.g.t}`); l.g.r.forEach((t) => console.log("  " + t.replace(/<\/?b>/g, ""))); l.g.b.forEach(([en, de]) => console.log(`  BEISPIEL: ${ohneFarbe(en)} – ${de}`)); l.g.x.forEach(([f, r, g]) => console.log(`  FALLE: falsch „${f}“, richtig „${r}“: ${g}`));
        console.log("Lücken:"); l.l.forEach((q) => console.log(`  ${mitLuecke(q)} (LÖSUNG: ${q[1]}, FALSCH: ${q[2]} | ${q[3]})\n    DE: ${q[5]} · ${q[4]}`)); console.log("Sätze:"); l.b.forEach((b) => console.log(`  ${b[0]} → ${b.slice(1).join(" / ")}`)); console.log("Antworten:"); l.a.forEach((a) => console.log(`  ${a[0]} (${a[1]}) → LÖSUNG: ${a[2]} FALSCH: ${a[3]} | ${a[4]} · ${a[5]}`));
      }
    }
  } catch (e) { console.error("Lektorat-Liste von Harbour Street konnte nicht erstellt werden: " + (e && e.message || e)); process.exit(2); }
  process.exit(0);
}

// English Club: Karten mit Beispielsatz, Aufgaben (Grammatik, Lesetexte, Situationen, Einstufung, Verben) und Texte
if (CLUB) {
  const browser = await chromium.launch();
  try {
    const d = await clubTexte(browser, datei), fest = d.aufgaben.length + d.verben.length;
    // Jeder Durchgang nimmt eine andere Zusammenstellung der Grammatikaufgaben; in jeder kommt jedes Wort und jeder Bauplan vor
    let start = 0, durchgang = 0, liste = aufgabenAuswahl(d, 0);
    const bloecke = (l) => Math.ceil((fest + l.length) / AUFGABEN);
    if (BLOCK === null) while (nrLauf - start >= bloecke(liste)) { start += bloecke(liste); liste = aufgabenAuswahl(d, ++durchgang); }
    const alle = [...d.aufgaben, ...d.verben.map((v) => ({ quelle: "Unregelmäßige Verben", frage: v.grund, loesung: v.past + " – " + v.pp, falsch: [], de: v.de })),
      ...liste.map((x) => ({ quelle: "Grammatik " + x.thema + " „" + x.titel + "“, " + x.stufe, frage: x.frage, loesung: x.loesung, falsch: x.falsch, de: x.hinweis }))];
    const K = waehle(d.karten, KARTEN), A = waehle(alle, AUFGABEN, nrLauf - start), E = textBloecke(d.texte.filter((x) => !/, (?:Erklärung|Hinweis)$/.test(x.quelle) && !/^(?:Situation|Einstufung)/.test(x.quelle)), 4000);
    const kopf = `Lektorat English Club ${TAG.split("-").reverse().join(".")} ${LAUF} · ${stand("Karten", K)} · ${stand("Aufgaben", A)}, Durchgang ${durchgang + 1} · ${stand("Texte", E)}`;
    if (args.includes("--json")) console.log(JSON.stringify({ tag: TAG, lauf: LAUF, karten: K, aufgaben: A, texte: E }, null, 1));
    else {
      console.log(kopf);
      if (!args.includes("--uebersicht")) {
        console.log("Prüfen wie beim VokabelTrainer. Unsicher = nicht ändern (siehe KORREKTUR.md, „English Club“ und Schritt L).");
        console.log(`\n## Karten (${K.eintraege.length}): Stimmt die Übersetzung? Passt der Satz zum Wort und das Deutsche zum Satz?`);
        for (const x of K.eintraege) console.log(`K${x.nr} [${x.stufe}, ${x.kapitel}] ${x.wort} – ${x.de}\n  EN: ${x.satzEn}\n  DE: ${x.satzDe}`);
        console.log(`\n## Aufgaben (${A.eintraege.length}): Ist die Lösung richtig und eindeutig? Ist jede falsche Antwort wirklich falsch? Stimmt der Hinweis?`);
        for (const x of A.eintraege) console.log(`A${x.nr} [${x.quelle}] ${x.frage}\n  LÖSUNG: ${x.loesung}${x.falsch.length ? `\n  FALSCH: ${x.falsch.join(" | ")}` : ""}${x.de ? `\n  DE: ${x.de}` : ""}`);
        console.log(`\n## Texte (${E.eintraege.length}): Stimmen Sprache und Regel?`);
        for (const x of E.eintraege) console.log(`E${x.nr} [${x.quelle}] ${x.text}`);
      }
    }
  } catch (e) {
    console.error("Lektorat-Liste des English Club konnte nicht erstellt werden: " + (e && e.message || e));
    await browser.close();
    process.exit(2);
  }
  await browser.close();
  process.exit(0);
}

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
    // Übungsaufgaben: [Quelle, Aufgabe, Lösung, falsche Antworten, Deutsch]
    const aufgaben = [], erkl = [];
    const T = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
    const auf = (quelle, frage, loesung, falsch, de) => aufgaben.push({ quelle: T(quelle), frage: T(frage), loesung: T(loesung), falsch: (falsch || []).map(T).filter(Boolean), de: T(de) });
    const erk = (quelle, text) => { if (T(text)) erkl.push({ quelle: T(quelle), text: T(text) }); };
    // Listen, die in der App nicht von außen erreichbar sind: aus dem Quelltext lesen
    const code = [...document.scripts].map((x) => x.textContent).join("\n");
    const zeilen = (name) => { const m = new RegExp("const " + name + "=rows\\(`([^`]*)`").exec(code); if (!m) throw new Error("Liste „" + name + "“ nicht gefunden"); return m[1].trim().split("\n").map((z) => z.split("|")); };
    const literal = (name) => { const m = new RegExp("const " + name + " = (\\[[\\s\\S]*?\\n  \\]);").exec(code); if (!m) throw new Error("Liste „" + name + "“ nicht gefunden"); return new Function("return " + m[1])(); };
    cc.uni.forEach((u, i) => {
      const q = "Uni-Start " + (i + 1) + " „" + u.title + "“";
      // Die App zeigt hier nur „Eine mögliche Antwort“; die anderen Sätze gelten nicht als falsch
      auf(q + " (Gespräch, mögliche Antwort)", "Aufgabe: " + u.task + " Gesagt wird: " + u.visitor, u.lines[u.answer][0], [], u.translation + " → " + u.lines[u.answer][1]);
      for (const l of u.lines) erk(q, l[0] + " (" + l[1] + "): " + l[2]);
    });
    if (typeof VT_SCH_GRAM === "undefined") throw new Error("Liste „VT_SCH_GRAM“ nicht gefunden");
    for (const m of VT_SCH_GRAM) {
      const q = "Schalter-Schnellkurs, Grammatik „" + m.titel + "“"; erk(q, m.muster + ": " + m.regel);
      for (const u of m.ueb) auf(q, u[0], u[1], [u[2], u[3]], u[4]);
    }
    for (const x of cc.items) {
      const q = "Lektion " + x.l + " „" + x.title + "“";
      auf(q, x.q + " – " + x.s.replace(/\[[^\]]*\]/, "___"), x.opts[0], x.opts.slice(1), x.de);
      auf(q + " (Verständnis)", x.q + " – " + x.line + " Frage: " + x.ask, x.answers[0], x.answers.slice(1), "");
      auf(q + " (Wort)", x.en, x.meaning, [], "");
      erk(q, x.line + " Regel: " + x.rule + " Aufgabe: " + x.task);
    }
    for (const [, titel, regel, ueb] of cc.tutor) {
      erk("Tutor „" + titel + "“", regel);
      for (const z of ueb) { const [f, l, ...w] = z.split("|"); auf("Tutor „" + titel + "“", f, l, w, ""); }
    }
    for (const sc of literal("SCEN")) for (const n of Object.values(sc.nodes)) {
      const q = "Gesprächssimulator „" + sc.title + "“", gut = n.ch.filter((c) => c.ok);
      auf(q, n.say[0], gut.map((c) => c.en).join(" / "), n.ch.filter((c) => !c.ok).map((c) => c.en), n.say[1] + " → " + gut.map((c) => c.de).join(" / "));
      for (const c of n.ch) erk(q, (c.ok ? "Richtig" : "Nicht ideal") + ": " + c.en + " – " + [c.fb, c.end].filter(Boolean).join(" "));
    }
    for (const s of zeilen("stories")) auf("Lesebibliothek „" + s[2] + "“", s[3] + " Frage: " + s[5], s[6], s.slice(7), "");
    for (const x of zeilen("extra")) { auf("Grammatik „" + x[0] + "“", x[2], x[3], x.slice(4, 6), x[6]); erk("Grammatik „" + x[0] + "“", x[1]); }
    for (const s of A12_STORIES) for (const [f, wahr, warum] of s.qs) auf("Geschichte „" + s.title + "“ (stimmt / stimmt nicht)", s.en + " Aussage: " + f, wahr ? "stimmt" : "stimmt nicht", [], "Begründung: " + warum);
    for (const [name, liste] of [["Dialog", DIALOGS], ["Dialog A1/A2", A12_DIALOGS]]) liste.forEach((d, i) => auf(name + " " + (i + 1), d[0], d[2], [d[3], d[4]], d[1] + " → " + d[5]));
    for (const [falsch, wort, richtig, de] of ERR_HAND) auf("Fehlerjagd", falsch + " (Fehler: " + wort + ")", richtig, [], de);
    for (const [titel, text] of GR_TEXTS) auf("Lückentext „" + titel + "“ (in Klammern: zuerst die Lösung, dann die falschen Antworten)", text, "jeweils die erste", [], "");
    for (const b of A12_BUILDER) auf("Satz bauen", b[1], b[0], [], "");
    for (const [en, de, falsch] of SB_RAW.map((x) => [x[3].split("|").map((t) => t.replace(/:[A-Z]+$/, "")).join(" · "), x[2].replace(/\{[A-Z]+:([^}]*)\}/g, "$1"), x[5]])) auf("Satzbau (Bausteine)", de, en, falsch, "");
    for (const gr of Object.values(A12_SURVIVAL_PHRASES)) for (const [titel, liste] of gr) for (const [en, de] of liste) auf("Redewendung „" + titel + "“", de, en, [], "");
    for (const [a, b, de] of A12_OPPOSITES) auf("Gegenteile", a, b, [], de);
    for (const [a, b, de] of A12_PLURALS) auf("Mehrzahl", a, b, [], de);
    for (const [k, liste] of Object.entries(TEN_DATA)) for (const x of liste) auf("Formen " + k, x[0], x[2], x.slice(3), x[1]);
    for (const v of DB.irregular) auf("Unregelmäßige Verben", v[0], v[1] + " – " + v[2], [], v[3]);
    for (const x of PRON_ROWS) auf("Pronomen „" + x[0] + "“", x[1].join(" · "), x[3], [], x[2].join(" · ") + " → " + x[4]);
    for (const x of FS_PAIRS) { auf("Laute", x[0] + " / " + x[2], x[1] + " / " + x[3], [], ""); erk("Laute " + x[0] + " / " + x[2], x[4]); }
    // Grammatikaufgaben nach Muster; welche Aufgabe je Muster dran ist, entscheidet der Durchgang (unten)
    const muster = [];
    let grammatik = 0;
    const dp = new DOMParser();
    for (const g of GRAMMAR_TOPICS) {
      const m = new Map();
      for (const it of g.items) { grammatik++; const k = it.slice(1, 4).join("|"); if (!m.has(k)) m.set(k, []); m.get(k).push({ frage: T(it[0]), de: T(it[4]) }); }
      for (const [k, liste] of m) { const [l, ...w] = k.split("|"); muster.push({ quelle: "Grammatik „" + g.title + "“", loesung: l, falsch: w, liste }); }
      const doc = dp.parseFromString(String(g.rule || ""), "text/html");
      doc.querySelectorAll("s").forEach((el) => { el.textContent = "[durchgestrichen: " + el.textContent + "]"; });
      erk("Grammatik-Lektion „" + g.title + "“", [...doc.querySelectorAll("h4, h5, p, summary, li, td, th")].filter((el) => !el.querySelector("p, li")).map((el) => el.textContent.trim()).filter(Boolean).join(" ¦ "));
    }
    return { saetze, woerter, aufgaben, erkl, muster, grammatik, version: typeof vtNeuVersion === "function" ? vtNeuVersion() : null };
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

// Mindestzahlen für Aufgaben und Erklärungen: Fehlt eine ganze Liste, soll das auffallen statt still übergangen zu werden.
if (daten.aufgaben.length < 800 || daten.muster.length < 1000 || daten.erkl.length < 150) {
  console.error(`Lektorat-Liste unvollständig: ${daten.aufgaben.length} Aufgaben, ${daten.muster.length} Grammatikmuster, ${daten.erkl.length} Erklärungen (erwartet über 800, 1.000 und 150)`);
  process.exit(2);
}

const S = waehle(daten.saetze), W = waehle(daten.woerter);
// Durchgang: wie oft alle Aufgabenblöcke schon dran waren; davon hängt ab, welche Aufgabe je Muster gelesen wird
const aufgabenBloecke = Math.ceil((daten.aufgaben.length + daten.muster.length) / ANZAHL);
const durchgang = Math.max(0, Math.floor(nrLauf / aufgabenBloecke));
const A = waehle([...daten.aufgaben, ...daten.muster.map((x) => { const e = x.liste[durchgang % x.liste.length]; return { quelle: x.quelle + (x.liste.length > 1 ? ` (1 von ${x.liste.length} nach diesem Muster)` : ""), frage: e.frage, loesung: x.loesung, falsch: x.falsch, de: e.de }; })]);
const E = textBloecke(daten.erkl, 8000);
const kopf = `Lektorat ${TAG.split("-").reverse().join(".")} ${LAUF} · App-Version ${daten.version ?? "?"} · Satzpaare Block ${S.block} von ${S.bloecke} (Nr. ${zahl(S.von)}–${zahl(S.bis)} von ${zahl(S.gesamt)}) · Wortpaare Block ${W.block} von ${W.bloecke} (Nr. ${zahl(W.von)}–${zahl(W.bis)} von ${zahl(W.gesamt)}) · Aufgaben Block ${A.block} von ${A.bloecke} (Nr. ${zahl(A.von)}–${zahl(A.bis)} von ${zahl(A.gesamt)}) · Erklärungen Block ${E.block} von ${E.bloecke} (Nr. ${zahl(E.von)}–${zahl(E.bis)} von ${zahl(E.gesamt)})`;

if (args.includes("--json")) console.log(JSON.stringify({ tag: TAG, lauf: LAUF, version: daten.version, satzpaare: S, wortpaare: W, aufgaben: A, erklaerungen: E }, null, 1));
else if (args.includes("--uebersicht")) console.log(kopf);
else {
  console.log(kopf);
  console.log("Prüfen: Bedeutung, Wortwahl, Grammatik, Wortstellung, Rechtschreibung (Englisch britisch, Deutsch neue Rechtschreibung). Unsicher = nicht ändern (siehe KORREKTUR.md, Schritt L).\n");
  console.log(`## Satzpaare (${S.eintraege.length})`);
  for (const x of S.eintraege) console.log(`S${x.nr} [${x.quelle}]\n  EN: ${x.en}\n  DE: ${x.de}`);
  console.log(`\n## Wortpaare (${W.eintraege.length})`);
  for (const x of W.eintraege) console.log(`W${x.nr} [${x.quelle}] ${x.de} – ${x.en}`);
  console.log(`\n## Übungsaufgaben (${A.eintraege.length}): Ist die Lösung richtig und eindeutig? Ist jede falsche Antwort wirklich falsch? Passt das Deutsche?`);
  for (const x of A.eintraege) console.log(`A${x.nr} [${x.quelle}] ${x.frage}\n  LÖSUNG: ${x.loesung}${x.falsch.length ? `\n  FALSCH: ${x.falsch.join(" | ")}` : ""}${x.de ? `\n  DE: ${x.de}` : ""}`);
  console.log(`\n## Erklärungen (${E.eintraege.length}): Stimmt die Regel? Passen die Beispiele dazu?`);
  for (const x of E.eintraege) console.log(`E${x.nr} [${x.quelle}] ${x.text}`);
}
