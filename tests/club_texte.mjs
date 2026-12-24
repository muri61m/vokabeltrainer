// Sammelt alle Lerntexte des English Club (gelb/index.html) an einer Stelle, für die Inhaltsprüfung (tests/club_inhalt.mjs),
// die Sprachprüfung mit LanguageTool (tests/sprachpruefung.mjs --club) und das Stichproben-Lektorat (tools/lektorat.mjs --club).
// Liest nur. Ergebnis:
//   karten    [{wort, de, laut, stufe, kapitel, satzEn, satzDe}]
//   themen    [{nr, stufe, titel, untertitel, regel}]
//   banken    [[{frage, loesung, hinweis, falsch}]]  alle Grammatikaufgaben, je Thema eine Liste
//   aufgaben  [{quelle, frage, loesung, falsch, de}]  Lesefragen, Situationen, Einstufung, Fragen der Kapitel
//   texte     [{quelle, lang: "en"|"de"|"mix", text}]  Lesetexte, Musterantworten, Regeln und Erklärungen
//   verben    [{grund, past, pp, de}]
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
export const CLUB_DATEI = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "gelb", "index.html");

export async function clubTexte(browser, datei = CLUB_DATEI) {
  const page = await browser.newPage();
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await page.goto(pathToFileURL(datei).href);
  await page.waitForSelector(".course", { timeout: 30000 });
  const d = await page.evaluate(() => {
    const T = (x) => String(x ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/\s+/g, " ").trim();
    const karten = words.map((w) => { const s = satz(w) || []; return { wort: T(w[0]), de: T(w[1]), laut: T(w[2]), stufe: levels[levOf[w[3]]], kapitel: T(units[w[3]][0]), satzEn: T(s[0]), satzDe: T(s[1]) }; });
    const themen = lessons.map((l, i) => ({ nr: i + 1, stufe: levels[gl[i]], titel: T(l[0]), untertitel: T(l[1]), regel: T(l[2]) }));
    const banken = banks.map((b) => b.map(([q, a, h, o]) => ({ frage: T(q), loesung: T(a), hinweis: T(h), falsch: o.map(T).filter((x) => x !== T(a)) })));
    const aufgaben = [], texte = [];
    stories.forEach((s, i) => {
      const q = "Lesetext „" + T(s.title) + "“ (" + levels[Math.floor(i / 3)] + ")";
      texte.push({ quelle: q, lang: "en", text: T(s.body) }, { quelle: q + ", Musterantwort", lang: "en", text: T(s.model) }, { quelle: q + ", Schreibaufgabe", lang: "de", text: T(s.prompt) }, { quelle: q + ", Checkliste", lang: "de", text: s.rubric.map(T).join(" · ") });
      for (const [f, a, x, y, h] of s.questions) { aufgaben.push({ quelle: q, frage: T(f), loesung: T(a), falsch: [T(x), T(y)], de: T(h) }); texte.push({ quelle: q + ", Erklärung", lang: "mix", text: T(h) }); }
    });
    for (const [name, liste] of [["Situation", situations], ["Einstufung", placement]]) for (const x of liste) { const q = name + " (" + levels[x.l] + ")"; aufgaben.push({ quelle: q, frage: T(x.q), loesung: T(x.a), falsch: x.o.map(T).filter((o) => o !== T(x.a)), de: T(x.h) }); texte.push({ quelle: q + " „" + T(x.q) + "“", lang: "mix", text: T(x.h) }); }
    themen.forEach((t) => texte.push({ quelle: "Grammatik " + t.nr + " „" + t.titel + "“, Regel", lang: "mix", text: t.regel }));
    units.forEach((u, i) => { if (T(u[1])) texte.push({ quelle: "Kapitel „" + T(u[0]) + "“, Titel", lang: "de", text: T(u[1]) }); });
    const hinweise = new Map(); // gleiche Hinweise nur einmal
    banken.forEach((b, i) => b.forEach((x) => { if (x.hinweis && !hinweise.has(x.hinweis)) hinweise.set(x.hinweis, { quelle: "Grammatik " + (i + 1) + " „" + themen[i].titel + "“, Hinweis", lang: "mix", text: x.hinweis }); }));
    texte.push(...hinweise.values());
    return { karten, themen, banken, aufgaben, texte, verben: irregular.map((v) => ({ grund: v[0], past: v[1], pp: v[2], de: v[3] })) };
  });
  await page.close();
  if (fehler.length) throw new Error("Skriptfehler im English Club: " + fehler[0]);
  // Fehlt eine ganze Liste, soll das auffallen statt still übergangen zu werden
  const min = { karten: 5000, themen: 48, banken: 48, aufgaben: 140, texte: 400, verben: 100 };
  for (const [k, n] of Object.entries(min)) if (d[k].length < n) throw new Error(`English Club: nur ${d[k].length} Einträge in „${k}“ (erwartet mindestens ${n})`);
  return d;
}
// Die 27.000 Grammatikaufgaben entstehen aus wenigen Bauplänen mit austauschbaren Namen und Tätigkeiten. Diese Auswahl nimmt je Thema
// so wenige Aufgaben, dass jedes Wort, jeder Satzbau, jede Lösung und jeder Hinweis mindestens einmal vorkommt.
// durchgang: andere Zahl = andere Zusammenstellung, gleiche Zahl = immer dieselbe.
export function aufgabenAuswahl(d, durchgang = 0) {
  const aus = [];
  d.banken.forEach((b, i) => {
    const wort = (s) => s.match(/[\p{L}’'-]+|_|[^\s\p{L}]/gu) || [], zahl = new Map();
    for (const x of b) for (const w of new Set(wort(x.frage))) zahl.set(w, (zahl.get(w) || 0) + 1);
    // Satzbau: was direkt vor und nach der Lücke steht und wie der Satz beginnt; austauschbare Wörter (in unter 8 % der Aufgaben) zählen gleich
    const bau = (x) => { const w = wort(x.frage).map((y) => (zahl.get(y) || 0) >= b.length * .08 ? y : "•"), l = w.indexOf("_"); return [w[0], w[l - 1], w[l + 1]].join(" "); };
    let z = (durchgang + 1) * 7919 + i * 104729; // einfacher Zufall mit festem Anfang, damit derselbe Durchgang immer gleich ist
    const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
    const offen = b.map((x) => ({ x, r: zufall(), m: new Set([...wort(x.frage), "Lösung " + x.loesung, "Hinweis " + x.hinweis, "Bau " + bau(x)]) })).sort((p, q) => p.r - q.r), fertig = new Set();
    for (;;) {
      let best = null, n = 0;
      for (const o of offen) { let k = 0; for (const m of o.m) if (!fertig.has(m)) k++; if (k > n) { n = k; best = o; } }
      if (!best) break;
      best.m.forEach((m) => fertig.add(m)); aus.push({ thema: i + 1, titel: d.themen[i].titel, stufe: d.themen[i].stufe, ...best.x });
    }
  });
  return aus;
}
// Aufgabe mit eingesetzter Lösung als ganzer Satz, ohne die Angaben in Klammern: „If Emma _ the figures today, … (check)“
export const satzMitLoesung = (x) => x.frage.replace("_", x.loesung).replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
