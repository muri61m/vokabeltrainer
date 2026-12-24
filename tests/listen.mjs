// „Eigene Listen“ im VokabelTrainer: laden, üben, sichern, entfernen – und der Abgleich mit dem English Club.
// Beide Designs benutzen denselben Speicherplatz für die Listen; der Lernstand bleibt getrennt.
// Die Beispielliste ist erfunden. Echte Listen aus Schulbüchern gehören nicht in dieses Projekt.
// Aufruf: node tests/listen.mjs [chromium|firefox|webkit]
// Rückgabe: 0 = alles in Ordnung · 1 = Fehler
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { bericht } from "./bericht.mjs";
const require = createRequire(import.meta.url);
const BR = process.argv[2] || "chromium", art = require("playwright")[BR];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const server = http.createServer((req, res) => {
  let p = new URL(req.url, "http://x").pathname; if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !/\.(html|json|png|svg|js)$/.test(f) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": { html: "text/html; charset=utf-8", json: "application/json", png: "image/png", svg: "image/svg+xml", js: "text/javascript" }[f.split(".").pop()], "Cache-Control": "no-store" }); res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASIS = `http://127.0.0.1:${server.address().port}/`;
const zeilen = [], ergebnisse = [];
const check = (ok, name, info = "") => { ergebnisse.push(!!ok); zeilen.push(`${ok ? "OK   " : "FEHL "} ${name}${!ok && info ? " – " + (typeof info === "string" ? info : JSON.stringify(info)) : ""}`); console.log(zeilen.at(-1).slice(0, 1500)); return ok; };

const LISTE = "\ufeffListe\tEinheit\tKapitel\tEnglisch\tDeutsch\r\n" + [
  ["Unit 1", "Station 1", [["small", "klein"], ["little", "klein"], ["quiet", "still; ruhig; leise"], ["book", "das Buch; das Heft"], ["to say hello (to)", "grüßen; Grüße ausrichten (an)"], ["mouse, mice (pl)", "die Maus (Sg.), die Mäuse (Pl.)"], ["teacher", "der Lehrer / die Lehrerin"], ["own", "eigene/-r/-s"]]],
  ["Unit 1", "Station 2", [["zebra crossing", "der Zebrastreifen"], ["TV (= television)", "das Fernsehen; der Fernseher"], ["I'm late.", "Ich komme zu spät."], ["Let's …", "Lass/Lasst uns …"], ["a/one hundred", "(ein)hundert"], ["to help sb", "jmdm. helfen"]]],
  ["Extra", "", [["cat", "die Katze"], ["to daydream", "tagträumen"], ["either … or …", "entweder … oder …"], ["on Monday(s)", "am Montag; montags"], ["fish and chips", ""], ["to have a look at", "sich etw. ansehen; einen Blick werfen auf"]]],
].flatMap(([e, k, w]) => w.map((x) => ["Testbuch 1", e, k, ...x].join("\t"))).join("\r\n");

const browser = await art.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: "block", acceptDownloads: true, ...(BR === "firefox" ? {} : { isMobile: true, hasTouch: true }) });
await ctx.addInitScript(() => {
  window.confirm = () => true; window.alert = () => {};
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }, configurable: true });
});
const fehler = [];
async function trainer(c = ctx) {
  const p = await c.newPage(); p.setDefaultTimeout(9000); p.on("pageerror", (e) => fehler.push(e.message));
  await p.goto(BASIS + "index.html?direkt"); await p.waitForFunction(() => typeof runDiagnostics === "function" && typeof vtListen === "object" && document.readyState === "complete");
  await p.evaluate(() => { document.getElementById("splash")?.remove(); speech.speak = () => {}; userStats.sound = false; });
  return p;
}
const datei = (name, text) => ({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
const breit = (p) => p.evaluate(() => document.scrollingElement.scrollWidth > innerWidth + 1);
const p = await trainer();

try {
  // 1 · ohne Liste: nichts Neues im Weg
  const ohne = await p.evaluate(() => { vtAnsicht("einfach"); const e = /Eigene Listen/.test(document.getElementById("heute-mehr")?.innerText || ""); vtAnsicht("alle"); return { knopf: e, da: vtListen.alle().length }; });
  check(!ohne.knopf && !ohne.da, "Ohne Liste zeigt die einfache Ansicht keinen zusätzlichen Knopf", ohne);

  // 2 · laden über das Menü
  await p.evaluate(() => document.getElementById("btn-listen").click()); await p.waitForSelector("#li-datei", { state: "attached" });
  await p.setInputFiles("#li-datei", datei("ohne.txt", "dog;Hund\ncat;Katze")); await p.waitForFunction(() => /fehlen die Tabulatoren/.test(document.getElementById("li-msg").textContent));
  check(await p.evaluate(() => !vtListen.alle().length), "Unpassende Datei wird mit Hinweis abgelehnt");
  await p.setInputFiles("#li-datei", datei("Testbuch.txt", LISTE)); await p.waitForSelector("#li-ja button");
  const frage = await p.innerText("#modal-body"); check(/Testbuch 1/.test(frage) && /3 Kapitel · 19 Wörter/.test(frage), "Vor dem Laden wird gefragt: Name, Kapitel und Wörter", frage);
  await p.click('#li-ja button:has-text("Laden")'); await p.waitForSelector("#li-kap");
  const seite = await p.evaluate(() => ({ titel: document.getElementById("modal-title").textContent, modi: document.querySelectorAll("#li-modi button").length, text: document.getElementById("modal-body").innerText.replace(/\s+/g, " ") }));
  check(/Testbuch 1/.test(seite.titel) && seite.modi === 13 && /Unit 1 · 2 Kapitel · 0\/14/.test(seite.text) && /Extra/.test(seite.text) && !(await breit(p)), "Seite der Liste: 13 Übungen, alle Einheiten und Kapitel", seite);

  // 3 · Themenauswahl und Suche
  const tafel = await p.evaluate(() => { closeModal(); document.getElementById("btn-rubrics").click(); const a = document.getElementById("eigen-grid").innerText; const f = document.getElementById("rubric-search"); f.value = "zebra"; f.dispatchEvent(new Event("input", { bubbles: true })); return { a, b: document.getElementById("rubric-panel").innerText }; });
  await p.waitForTimeout(300); const suche = await p.evaluate(() => { const t = document.getElementById("rubric-panel").innerText, f = document.getElementById("rubric-search"); f.value = ""; f.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("btn-rubrics").click(); return t; });
  check(/Testbuch 1/.test(tafel.a) && /Station 2/.test(suche), "Themenauswahl zeigt die Liste, die Suche findet ihre Wörter", [tafel.a, suche.slice(0, 200)]);

  // 4 · Antworten: jede Bedeutung zählt, Falsches nicht
  const antw = await p.evaluate(() => {
    const W = new Map(vtListen.baum()[0].alle.pairs.map((x) => [x.en, x])), DE = "en-de", EN = "de-en";
    return [["to say hello", "to say hello (to)", EN, 1], ["mouse", "mouse, mice (pl)", EN, 1], ["mice", "mouse, mice (pl)", EN, 0], ["television", "TV (= television)", EN, 1], ["tv", "TV (= television)", EN, 1], ["I am late", "I'm late.", EN, 1], ["let's", "Let's …", EN, 1], ["one hundred", "a/one hundred", EN, 1], ["a hundred", "a/one hundred", EN, 1], ["to help somebody", "to help sb", EN, 1], ["either or", "either … or …", EN, 1], ["on Mondays", "on Monday(s)", EN, 1], ["big", "small", EN, 0],
      ["ruhig", "quiet", DE, 1], ["leise", "quiet", DE, 1], ["still; leise", "quiet", DE, 1], ["laut", "quiet", DE, 0], ["das Buch", "book", DE, 1], ["Heft", "book", DE, 1], ["die Lehrerin", "teacher", DE, 1], ["Lehrer", "teacher", DE, 1], ["eigener", "own", DE, 1], ["die Maus", "mouse, mice (pl)", DE, 1], ["Lasst uns", "Let's …", DE, 1], ["hundert", "a/one hundred", DE, 1], ["einhundert", "a/one hundred", DE, 1], ["jemandem helfen", "to help sb", DE, 1], ["montags", "on Monday(s)", DE, 1], ["der Hund", "cat", DE, 0]]
      .filter(([v, en, d, soll]) => !!answerCheck(v, W.get(en), d, false) !== !!soll).map((x) => x.join(" · "));
  });
  check(!antw.length, "Schreiben: jede Bedeutung und jede Kurzform zählt, falsche Wörter nicht", antw);

  // 5 · alle 13 Übungen in allen Kapiteln mit richtigen Antworten
  const lauf = await p.evaluate(() => {
    const f = [], el = (x) => document.getElementById(x), alle = (q) => [...document.querySelectorAll(q)], z = (...x) => f.push(x.join(" · ")); let n = 0;
    userStats.size = 0;
    for (const id of vtListen.rubriken().keys()) for (const m of RUBRIC_MODES) for (const dir of ["de-en", "en-de"]) {
      S.dir = userStats.dir = dir; S.mode = m; startSession(id); if (S.rubric !== id) z(id, m, "falsches Thema");
      if (m === "match" || m === "memory") { for (const w of S.waves) for (let i = 0; i < w.length; i++) for (let j = 0; j < i; j++) if (vtListen.gleich(w[i], w[j])) z(id, m, "gleiche Bedeutung in einer Runde", w[i].en, w[j].en);
        if (m === "match") for (const x of S.waves[0]) { alle("#col-l button").find((b) => b.textContent === x.de && !/state-(m|c)/.test(b.className)).click(); alle("#col-r button").find((b) => b.textContent === x.en && !/state-(m|c)/.test(b.className)).click(); if (alle("#stage .state-wrong").length) z(id, "Paar falsch", x.en); }
        TimerManager.clearAll(); n++; continue; }
      if (m === "sprint") { el("go").click(); if (alle("#opts button").length !== 4) z(id, "Sprint ohne vier Antworten"); TimerManager.clearAll(); n++; continue; }
      if (m === "sentence" || m === "trans") RENDER[m]();
      const laenge = S.queue.length; if (!laenge) z(id, m, "keine Aufgaben");
      for (let i = 0; i < laenge; i++) {
        S.queue.length = laenge; S.idx = i; S.locked = false; S.tries = 1; RENDER[m](); const x = S.queue[i], s = sides(x), wer = [id, m, dir, x.en].join(" · "), e = vtListen.info(x), kurz = s.t === "en" ? vtKopf(x) : e ? e.erste : cleanSpeakableText(x.de); n++;
        const wahl = (t) => { const b = alle("#opts button").filter((y) => y.textContent === t); if (b.length !== 1) return z(wer, "Lösung " + b.length + "-mal"); b[0].click(); return b[0]; };
        if (m === "quiz" || m === "listen" || m === "sentence") { const b = wahl(m === "quiz" ? x[s.t] : m === "listen" ? x.de : x.en); if (b && !b.classList.contains("state-correct")) z(wer, "richtige Antwort abgelehnt"); }
        else if (m === "write") { el("answer").value = kurz; alle("#acts button").pop().click(); if (!alle("#fb .ok").length) z(wer, "abgelehnt: " + kurz); }
        else if (m === "dictate") { el("d-in").value = vtKopf(x); el("d-ok").click(); if (!alle("#fb .ok").length) z(wer, "Diktat abgelehnt"); }
        else if (m === "puzzle") { const w = vtKopf(x).split(" "); for (const c of w.length > 2 ? w : w.join(" ").split("")) alle("#tiles button").find((b) => !b.disabled && b.textContent === (c === " " ? "␣" : c))?.click(); if (!alle("#fb .ok").length) z(wer, "nicht lösbar"); }
        else if (m === "trans") { const q = exampleFor(x); if (q) { el("tr-in").value = q.en; el("tr-ok").click(); if (!alle("#fb .good-box").length) z(wer, "Satz abgelehnt"); } }
        else if (m === "exam") { const ok = S.ok; if (el("answer")) { el("answer").value = kurz; el("ok").click(); } else wahl(x[s.t]); if (S.ok !== ok + 1) z(wer, "Test abgelehnt"); }
        if (/undefined|\[object/.test(el("stage").innerText)) z(wer, "Text"); TimerManager.clearAll();
      }
      S.queue.length = laenge; S.idx = laenge; S.locked = false; RENDER[m](); if (!/Zur Liste/.test(el("stage").textContent)) z(id, m, "am Ende fehlt „Zur Liste“");
    }
    return { f, n };
  });
  check(!lauf.f.length && lauf.n > 500, `Alle 13 Übungen laufen in jedem Kapitel mit richtigen Antworten durch (${lauf.n} Aufgaben)`, lauf.f.slice(0, 6));

  // 6 · Auswahl: vier Antworten, nie zwei richtige
  const auswahl = await p.evaluate(() => { const f = new Set(); for (let i = 0; i < 40; i++) for (const x of vtListen.baum()[0].alle.pairs) for (const [t, d] of [["en", "de-en"], ["de", "en-de"]]) { const o = choices(x, t); if (o.length !== 4 || new Set(o.map((y) => y[t])).size !== 4 || o.some((y) => y !== x && answerCheck(y[t], x, d, false))) f.add(x.en + " " + t); } return [...f]; });
  check(!auswahl.length, "Auswahl: immer vier Antworten, nie eine zweite richtige", auswahl);

  // 7 · Selbsttest bleibt grün
  const rot = await p.evaluate(() => runDiagnostics().rows.filter((x) => x.status === "fail").map((x) => x.name + ": " + x.detail));
  check(!rot.length, "Selbsttest bleibt mit geladener Liste ohne rote Zeile", rot);

  // 8 · English Club: gleiche Liste, gleiche Leseregeln, getrennter Lernstand
  const club = await ctx.newPage(); club.setDefaultTimeout(9000); club.on("pageerror", (e) => fehler.push("English Club: " + e.message));
  await club.goto(BASIS + "gelb/index.html"); await club.waitForFunction(() => typeof listenAusText === "function" && typeof main === "object");
  const namen = await p.evaluate(() => Object.entries(vtListen.gemeinsam).map(([k, v]) => [k, v.toString()]));
  const ungleich = await club.evaluate((N) => N.filter(([k, t]) => { try { return (0, eval)(k).toString() !== t; } catch (_) { return true; } }).map(([k]) => k), namen);
  check(namen.length >= 9 && !ungleich.length, "Beide Designs lesen Listen mit denselben Regeln", ungleich.join(", ") + " ist in index.html und gelb/index.html verschieden");
  const c1 = await club.evaluate(() => ({ n: listen.map((l) => l.n).join(), w: eigenW.length, stand: Object.keys(p.cards || {}).length }));
  check(c1.n === "Testbuch 1" && c1.w === 19 && !c1.stand, "Im VokabelTrainer geladene Liste erscheint im English Club, der Lernstand bleibt getrennt", c1);
  await club.evaluate(() => listenNehmen(listenAusText("dog\tder Hund\ncow\tdie Kuh\nhorse\tdas Pferd\npig\tdas Schwein", "Probebuch").listen));
  const kam = await p.waitForFunction(() => vtListen.alle().map((l) => l.n).sort().join() === "Probebuch,Testbuch 1", null, { timeout: 4000 }).then(() => 1, () => 0);
  check(kam, "Im English Club geladene Liste erscheint sofort im VokabelTrainer");
  await p.evaluate(() => vtListen.weg("Testbuch 1")); const fort = await club.waitForFunction(() => listen.map((l) => l.n).join() === "Probebuch", null, { timeout: 4000 }).then(() => 1, () => 0);
  check(fort, "Im VokabelTrainer entfernte Liste verschwindet auch im English Club"); await club.close();

  // 9 · Entfernen während der Übung, Lernstand bleibt, einfache Ansicht
  await p.evaluate((t) => { vtListen.nehmen(vtListen.ausText(t, "x").listen); vtListenAktuell(); }, LISTE);
  const einfach = await p.evaluate(() => { vtAnsicht("einfach"); const b = [...document.querySelectorAll("#heute-mehr button")].find((x) => /Eigene Listen/.test(x.textContent)); if (b) b.click(); const e = { knopf: !!b, listen: /Testbuch 1/.test(document.getElementById("modal-body").innerText) }; closeModal(); vtListeStart([...vtListen.rubriken().keys()].find((k) => /Station 1/.test(k))); e.aufgabe = /eigen\|Testbuch 1/.test(S.rubric) && document.getElementById("stage").innerText.length > 5; return e; });
  check(einfach.knopf && einfach.listen && einfach.aufgabe && !(await breit(p)), "Einfache Ansicht: Knopf „Eigene Listen“ führt zur Liste und in die Übung", einfach);
  const weg = await p.evaluate(() => { vtAnsicht("alle"); const x = vtListen.baum().find((l) => l.name === "Testbuch 1").alle.pairs.find((y) => y.en === "zebra crossing"), k = makePairId(x), vorher = JSON.stringify(srsMap[k]); S.mode = "quiz"; startSession([...vtListen.rubriken().keys()].find((y) => /Station 2/.test(y))); for (const l of vtListen.alle().map((y) => y.n)) vtListen.weg(l); vtListenAktuell(); return { stand: !!vorher && JSON.stringify(srsMap[k]) === vorher, thema: S.rubric, aufgabe: !!current(), leer: !vtListen.alle().length }; });
  check(weg.stand && weg.leer && !/^eigen/.test(weg.thema) && weg.aufgabe, "Entfernen mitten in der Übung: Lernstand bleibt, die App zeigt ein anderes Thema", weg);

  // 10 · Sicherung: Liste und Lernstand kommen auf einem neuen Gerät zurück; Gerätecode ohne Liste
  const sicher = await p.evaluate((t) => { vtListen.nehmen(vtListen.ausText(t, "x").listen); vtListenAktuell(); return { d: backupData(), code: new TextDecoder().decode(Uint8Array.from(atob(makeSyncCode().slice(7)), (x) => x.charCodeAt(0))) }; }, LISTE);
  const neu = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: "block" }), q = await trainer(neu);
  const zurueck = await q.evaluate((d) => { restoreBackup(d); const x = vtListen.baum()[0]?.alle.pairs.find((y) => y.en === "zebra crossing"); return { n: vtListen.alle().map((l) => l.n).join(), stand: !!(x && rec(x)) }; }, sicher.d);
  check(zurueck.n === "Testbuch 1" && zurueck.stand && /"listen":/.test(sicher.d) && !/"listen":/.test(sicher.code) && /zebra crossing/.test(sicher.code), "Sicherung bringt Liste und Lernstand auf ein neues Gerät, der Sync-Code nur den Lernstand", zurueck);
  await q.reload(); await q.waitForFunction(() => typeof vtListen === "object"); check(await q.evaluate(() => vtListen.baum()[0]?.alle.pairs.length === 19), "Nach dem Neuladen ist die Liste noch da");

  // 11 · kaputte Daten im Speicher
  for (const boese of ["{", "7", '[{"n":"<b>x","k":[["","",[["a","b"],[1,2],null]]]},null,5]', '[{"n":"x"}]']) await q.evaluate((t) => localStorage.setItem(vtListen.listenKey, t), boese), await q.reload(), await q.waitForFunction(() => typeof vtListen === "object" && typeof S === "object"), check(await q.evaluate(() => { openListen(); const ok = !document.querySelector("#modal-body b b"); closeModal(); return ok && !!S.queue; }), "Beschädigter Speicher legt die App nicht lahm: " + boese.slice(0, 24));
  await neu.close();

  // 12 · Liste aus einem Link (#liste=…): ohne Startauswahl, erst nach der Rückfrage, nichts davon geht an den Server
  const packen = (t) => zlib.deflateRawSync(Buffer.from(t)).toString("base64url"), netz = [];
  const dritt = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: "block" }); dritt.on("request", (r) => netz.push(r.method() + " " + r.url()));
  const l = await dritt.newPage(); l.setDefaultTimeout(9000); l.on("pageerror", (e) => fehler.push("Link: " + e.message));
  await l.goto(BASIS + "index.html#liste=" + packen(LISTE)); await l.waitForSelector("#li-ja button");
  const ausLink = await l.evaluate(() => ({ text: /Testbuch 1/.test(document.getElementById("modal").innerText), da: vtListen.alle().length, adresse: location.href.includes("#"), auswahl: !!document.getElementById("auswahl") }));
  check(ausLink.text && !ausLink.da && !ausLink.adresse && !ausLink.auswahl && !(await breit(l)), "Liste aus einem Link: fragt zuerst, Adresse ist danach sauber, keine Startauswahl davor", ausLink);
  await l.waitForFunction(() => !document.getElementById("splash")); await l.locator("#li-ja button", { hasText: "Laden" }).click();
  check(await l.evaluate(() => vtListen.alle().map((x) => x.n).join() === "Testbuch 1" && vtListen.baum()[0].alle.pairs.length === 19), "Liste aus einem Link: nach „Laden“ ist sie vollständig da");
  await l.evaluate((h) => { location.hash = h; }, "liste=" + packen(LISTE.replaceAll("Testbuch 1", "Testbuch 2"))); await l.waitForFunction(() => /Testbuch 2/.test(document.getElementById("li-ja")?.closest("#modal")?.innerText || ""));
  await l.locator("#li-ja button", { hasText: "Abbrechen" }).click(); check(await l.evaluate(() => vtListen.alle().map((x) => x.n).join() === "Testbuch 1"), "Liste aus einem Link: auch bei offener Seite, „Abbrechen“ ändert nichts");
  const schlechteLinks = [];
  for (const [h, soll] of [["%%%", /keine lesbare Liste/], [packen(LISTE).slice(0, 90), /keine lesbare Liste/], ["", /keine lesbare Liste|fehlen die Tabulatoren/], [packen("nur Text"), /diesem Link fehlen/], [packen("dog\tHund"), /diesem Link stehen zu wenige/], [packen("a\tb\n".repeat(2e6)), /keine lesbare Liste/]]) {
    await l.goto("about:blank"); await l.goto(BASIS + "index.html#liste=" + h); const t = await l.waitForFunction(() => document.getElementById("li-msg")?.textContent, null, { timeout: 5000 }).then((x) => x.jsonValue(), () => "kein Hinweis");
    if (!soll.test(t) || await l.evaluate(() => vtListen.alle().length !== 1 || location.href.includes("#"))) schlechteLinks.push([h.slice(0, 20), t]);
  }
  check(!schlechteLinks.length, "Kaputte, leere und viel zu große Links: verständlicher Hinweis, vorhandene Listen bleiben", schlechteLinks);
  check(!netz.some((u) => /liste=/.test(u) || !/^GET http:\/\/127\.0\.0\.1|^GET (data|blob):/.test(u)), "Aus dem Link geht nichts an einen Server", netz.filter((u) => /liste=/.test(u) || !/^GET/.test(u)).map((u) => u.slice(0, 80)));
  await dritt.close();
} catch (e) { check(false, "Prüfung bis zum Ende gelaufen", e.stack.slice(0, 900)); }
check(!fehler.length, "Keine Skriptfehler", fehler.slice(0, 5));

const schlecht = ergebnisse.filter((x) => !x).length, satz = `Ergebnis: ${ergebnisse.length - schlecht} OK, ${schlecht} FEHL`;
console.log("\n" + satz); bericht("Eigene Listen", zeilen, satz);
await browser.close(); server.close(); process.exit(schlecht ? 1 : 0);
