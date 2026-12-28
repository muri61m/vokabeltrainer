// Zufallsklicks in Harbour Street (hafen/index.html): vier Geräte tippen auf zufällige Knöpfe, geben richtige und unsinnige Antworten ein, laden neu, wechseln die Adresse, und die Uhr springt tageweise weiter.
// Gesucht werden Skriptfehler, kaputte Anzeigen, leere Seiten, Seiten ohne Knopf, Überbreite und ein beschädigter Lernstand. Der Startwert wechselt täglich und steht im Ergebnis.
// Aufruf: node tests/hafen_zufall.mjs [Klicks je Gerät, Standard 2500] [Startwerte, z. B. 1,2,3,4]   Rückgabe: 0 = in Ordnung · 1 = Funde
import { bericht } from "./bericht.mjs"; import { pw, webserver, stimme } from "./hafen_hilfe.mjs";
const N = +process.argv[2] || 2500, tagNr = Math.floor(Date.now() / 864e5) * 4, SEEDS = process.argv[3] ? process.argv[3].split(",").map(Number) : [0, 1, 2, 3].map((i) => tagNr + i), W = await webserver(), b = await pw.chromium.launch(), alle = new Set(); let klicks = 0, fertigN = 0; const arten = {};
await Promise.all(SEEDS.map(async (seed) => {
  const c = await b.newContext({ viewport: { width: [360, 390, 768, 1280][seed % 4], height: 800 }, serviceWorkers: "block", reducedMotion: "reduce", acceptDownloads: true }), p = await c.newPage(); p.on("pageerror", (e) => alle.add(`Startwert ${seed}: Skriptfehler ${e.message}`));
  await p.addInitScript(stimme, seed % 4 === 3 ? "ohne" : "gut"); await p.addInitScript(() => { const D = Date, v = +(localStorage.zeitversatz || 0); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + v); } static now() { return D.now() + v; } }; window.open = () => null; });
  await p.goto(W.app); await p.evaluate(() => { for (let l = 1; l <= 6; l++) for (const [a, n] of [["w", 10], ["l", 7], ["b", 6]]) for (let i = 0; i < n; i++) S.karten[l + a + i] = { b: 3, f: tag(), r: 3, x: 0 }; sichere(); }); let zufall = seed * 7919 + 13;
  for (let i = 0; i < N; ) {
    await p.waitForSelector("#app *"); const r = await p.evaluate(async ([z, anzahl]) => {
      const w = () => ((z = (z * 1103515245 + 12345) % 2147483648), z / 2147483648), bad = [], arten = {}; let letzte = "", n = 0;
      for (; n < anzahl; n++) {
        const dl = document.querySelector("dialog[open]"), k = [...(dl || document.querySelector("#app")).querySelectorAll("a,button,select")].filter((x) => !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== "hidden" && !["mgit", "design", "neuladen", "ladenknopf"].includes(x.id)); if (!k.length) { bad.push("kein Knopf nach " + letzte); break; }
        const f = document.querySelector("#ein:not(:disabled)"), s = document.querySelector("#suche"), q = lauf?.aufgaben[lauf.i];
        if (q) arten[q.art] = (arten[q.art] || 0) + 1;
        if (f && q && !dl && w() < 0.75) { f.value = w() < 0.6 ? q.ziele[0] : ["xx", "  ", "a'b <b>", "I I I", "’"][Math.floor(w() * 5)]; f.dispatchEvent(new Event("input", { bubbles: true })); letzte = "tippen"; const t = document.querySelector("#pruefe"); if (!t.disabled) t.click(); }
        else if (s && w() < 0.3) { s.value = ["", "the", "(", "ß", "zzz"][Math.floor(w() * 5)]; s.dispatchEvent(new Event("input", { bubbles: true })); letzte = "suchen"; }
        else { let x = k[Math.floor(w() * k.length)]; if (x.id === "raus" && w() < 0.85) x = k.at(-1); if (q?.art === "wahl" && !q.fertig && w() < 0.6) x = k.find((y) => y.querySelector("span")?.textContent === q.richtig) || x; const weiterK = document.querySelector("#weiter"); if (weiterK && !dl && w() < 0.7) x = weiterK; if (/^(loeschen)$/.test(x.id) && w() < 0.7) continue; letzte = (x.id || x.className || x.tagName) + " " + (x.innerText || "").slice(0, 25); if (x.tagName === "SELECT") { x.selectedIndex = Math.floor(w() * x.options.length); x.dispatchEvent(new Event("change", { bubbles: true })); } else x.click(); }
        if (n % 3 === 0) await new Promise((r) => setTimeout(r, 0)); const a = document.querySelector("#app").innerText; if (!a.trim()) { await new Promise((r) => setTimeout(r, 30)); if (!document.querySelector("#app").innerText.trim()) bad.push("leere Seite nach " + letzte); } if (/undefined|NaN|\[object|Invalid Date|\{\w:/.test(a)) bad.push("kaputte Anzeige nach " + letzte); if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) bad.push("zu breit nach " + letzte + " " + location.hash);
        const d = pruefeStand(JSON.parse(JSON.stringify(S))); if (d.schaden || JSON.stringify(d.s.karten) !== JSON.stringify(S.karten)) bad.push("Lernstand beschädigt nach " + letzte); if (lauf && lauf.aufgaben.length > 400) bad.push("Übung wächst ohne Ende"); if (bad.length) break;
      }
      return { z, n: n + 1, bad, arten, fertig: Object.values(S.schritte).reduce((a, x) => a + x.length, 0) };
    }, [zufall, 250]).catch((e) => ({ z: zufall + 1, n: 1, bad: /context was destroyed|navigation/.test(e.message) ? [] : [String(e.message).split("\n")[0]], arten: {} }));
    zufall = r.z; i += r.n; klicks += r.n; fertigN = Math.max(fertigN, r.fertig || 0); for (const a in r.arten) arten[a] = (arten[a] || 0) + r.arten[a]; r.bad.forEach((x) => alle.add(`Startwert ${seed}: ${x}`));
    await p.evaluate(() => { localStorage.zeitversatz = +(localStorage.zeitversatz || 0) + 864e5 * 2; }); await p.goto(W.app + "?" + i + ["#/", "#/wiederholen", "#/lektion/" + ((i % 48) + 1) + "/4", "#/ich", "#/nachschlagen", "#/test/B1"][(i / 250 + seed | 0) % 6]);
    const s = await p.evaluate(() => defekt); if (s) alle.add(`Startwert ${seed}: Lernstand nach dem Neuladen beschädigt`);
  } await c.close();
}));
for (const a of ["szene", "wort", "regel", "wahl", "bau", "tipp"]) if (!arten[a]) alle.add("Aufgabenart kam nicht vor: " + a);
await b.close(); const zeilen = alle.size ? [...alle].map((x) => "FEHL  " + x) : ["OK    Keine Funde"], erg = `${klicks} Klicks · Startwerte ${SEEDS.join(", ")} · bis zu ${fertigN} Schritte geschafft · ${Object.entries(arten).map(([a, n]) => a + " " + n).join(", ")} · ${alle.size} Funde`; zeilen.forEach((z) => console.log(z)); console.log("\n" + erg); bericht("Harbour Street Zufallsklicks", zeilen, erg); process.exit(alle.size ? 1 : 0);
