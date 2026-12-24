// Prüfung in echten, fertig installierten Browsern (nicht in Test-Nachbauten): Safari auf dem Mac, Safari auf dem
// iPhone (Simulator von Apple), Edge auf Windows, Chrome auf Android (Emulator von Google).
// Ohne Zusatzpakete: gesteuert wird über die Schnittstelle, die der Browser selbst mitbringt.
// Aufruf: node tests/echt.mjs <Name> webdriver <http://127.0.0.1:4444> '<capabilities als JSON>'
//         node tests/echt.mjs <Name> cdp <http://127.0.0.1:9222> [Adresse der App aus Sicht des Geräts, z. B. http://127.0.0.1:8123]
//         node tests/echt.mjs <Name> seite "<Befehl, der eine Adresse im Browser öffnet>"   (z. B. "xcrun simctl openurl GERÄT")
//           Ohne Fernsteuerung: Der Prüfserver hängt an die ausgelieferte Seite ein kleines Skript an, das die Prüfschritte
//           abholt und ausführt. Tippen und Eingeben sind dabei nachgestellt. Die Dateien selbst bleiben unverändert.
// Rückgabe: 0 = in Ordnung · 1 = Fehler in der App · 3 = Browser ließ sich nicht steuern (kein Fehler der App)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [NAME, ART, ZIEL, EXTRA] = process.argv.slice(2);
if (!NAME || !/^(webdriver|cdp|seite)$/.test(ART) || !ZIEL) { console.error("Aufruf siehe Dateikopf"); process.exit(3); }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png" };
// Weg „seite“: Skript in der Seite holt Befehle ab (POST, damit der Offline-Dienst nichts zwischenspeichert) und schickt Ergebnisse zurück
const HELFER = `<script>(async()=>{const ich=String(Math.random());for(;;){try{const r=await fetch("/__befehl",{method:"POST",body:ich});if(r.status!==200)continue;const b=await r.json();let a;try{a={r:await (0,eval)(b.code)}}catch(e){a={e:String((e&&e.stack)||e)}}await fetch("/__antwort",{method:"POST",body:JSON.stringify({id:b.id,...a})})}catch(_){await new Promise(r=>setTimeout(r,500))}}})()</` + `script>`;
const post = { wartend: null, befehle: [], offen: new Map(), seite: "", neu: () => {} };
const lies = (q) => new Promise((r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => r(b)); });
const gib = () => { if (post.wartend && post.befehle.length) { const s = post.wartend; post.wartend = null; s.writeHead(200, { "Content-Type": "application/json" }); s.end(JSON.stringify(post.befehle.shift())); } };
const server = http.createServer(async (q, s) => {
  if (ART === "seite" && q.method === "POST") {
    const b = await lies(q);
    if (q.url === "/__befehl") { if (b !== post.seite) { post.seite = b; post.neu(); } if (post.wartend) { post.wartend.writeHead(204); post.wartend.end(); } post.wartend = s; setTimeout(() => { if (post.wartend === s) { post.wartend = null; s.writeHead(204); s.end(); } }, 20000); gib(); return; }
    if (q.url === "/__antwort") { const a = JSON.parse(b), o = post.offen.get(a.id); if (o) { post.offen.delete(a.id); o(a); } s.writeHead(204); s.end(); return; }
  }
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/+/, "") || "index.html");
  if (!f.startsWith(ROOT + path.sep) || !TYPES[path.extname(f)] || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { "Content-Type": TYPES[path.extname(f)], "Cache-Control": "no-cache" });
  if (ART === "seite" && f.endsWith("index.html")) { s.end(fs.readFileSync(f, "utf8").replace("</head>", () => HELFER + "</head>")); return; }
  fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(Number(process.env.PORT_APP || 0), "127.0.0.1", r));
const URL_APP = `http://127.0.0.1:${server.address().port}/index.html?direkt`;
const PAUSE = Number(process.env.TON_PAUSE || 20000); // Wartezeit, wenn das Gerät eine Sprache noch nicht sprechen kann (Stimme lädt)
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [], note = (status, name, detail = "") => { results.push({ status, name, detail: String(detail) }); console.log(`${status.padEnd(5)} ${name}${detail ? " – " + detail : ""}`); }, check = (ok, name, detail) => { note(ok ? "OK" : "FEHL", name, detail); return ok; };

// ---------- Steuerung ----------
async function webdriver() {
  const ruf = async (m, p, body) => {
    const r = await fetch(ZIEL + p, { method: m, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(420000) });
    const j = await r.json().catch(() => ({})); if (!r.ok || (j.value && j.value.error)) throw new Error((j.value && (j.value.error + ": " + j.value.message)) || "HTTP " + r.status); return j.value;
  };
  const s = await ruf("POST", "/session", { capabilities: { alwaysMatch: JSON.parse(EXTRA || "{}") } }), b = "/session/" + s.sessionId;
  await ruf("POST", b + "/timeouts", { script: 400000, pageLoad: 120000 });
  const el = async (sel) => Object.values(await ruf("POST", b + "/element", { using: "css selector", value: sel }))[0];
  return {
    info: `${s.capabilities.browserName} ${s.capabilities.browserVersion} · ${s.capabilities.platformName || ""} ${s.capabilities["safari:platformVersion"] || ""}`.trim(),
    goto: (u) => ruf("POST", b + "/url", { url: u }), reload: () => ruf("POST", b + "/refresh", {}),
    eval: async (fn, arg) => { const r = await ruf("POST", b + "/execute/async", { script: `const cb = arguments[arguments.length - 1]; Promise.resolve().then(() => (${fn})(arguments[0])).then((r) => cb({ r: r === undefined ? null : r }), (e) => cb({ e: String((e && e.stack) || e) }));`, args: [arg === undefined ? null : arg] }); if (r.e) throw new Error("Seite: " + r.e.slice(0, 400)); return r.r; },
    tap: async (sel) => ruf("POST", `${b}/element/${await el(sel)}/click`, {}),
    type: async (sel, text) => ruf("POST", `${b}/element/${await el(sel)}/value`, { text }),
    shot: async () => Buffer.from(await ruf("GET", b + "/screenshot"), "base64"),
    ende: () => ruf("DELETE", b).catch(() => {}),
  };
}
async function cdp() {
  let seiten = await (await fetch(ZIEL + "/json/list")).json(); let t = seiten.find((x) => x.type === "page");
  if (!t) t = await (await fetch(ZIEL + "/json/new?about:blank", { method: "PUT" })).json();
  const v = await (await fetch(ZIEL + "/json/version")).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]*/, ZIEL.replace(/^http/, "ws"))), offen = new Map(); let nr = 0, geladen = () => {};
  await new Promise((r, x) => { ws.onopen = r; ws.onerror = () => x(new Error("keine Verbindung zum Browser")); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && offen.has(d.id)) { const [r, x] = offen.get(d.id); offen.delete(d.id); d.error ? x(new Error(d.error.message)) : r(d.result); } else if (d.method === "Page.loadEventFired") geladen(); };
  const ruf = (method, params = {}) => new Promise((r, x) => { const id = ++nr; const uhr = setTimeout(() => x(new Error("Zeitüberschreitung bei " + method)), 420000); offen.set(id, [(w) => { clearTimeout(uhr); r(w); }, (e) => { clearTimeout(uhr); x(e); }]); ws.send(JSON.stringify({ id, method, params })); });
  await ruf("Page.enable"); await ruf("Runtime.enable");
  const laden = async (method, params) => { const p = new Promise((r) => { geladen = r; setTimeout(r, 120000); }); await ruf(method, params); await p; };
  const mach = async (fn, arg) => { const r = await ruf("Runtime.evaluate", { expression: `Promise.resolve().then(() => (${fn})(${JSON.stringify(arg === undefined ? null : arg)}))`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error("Seite: " + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text).slice(0, 400)); return r.result.value; };
  const tap = async (sel) => { const p = await mach((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); for (const type of ["mousePressed", "mouseReleased"]) await ruf("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); };
  return { info: v.Browser + (v["Android-Package"] ? " · Android" : ""), goto: (u) => laden("Page.navigate", { url: u }), reload: () => laden("Page.reload", {}), eval: mach, tap,
    type: async (sel, text) => { await tap(sel); await ruf("Input.insertText", { text }); }, shot: async () => Buffer.from((await ruf("Page.captureScreenshot", { format: "png" })).data, "base64"), ende: async () => ws.close() };
}

async function seite() {
  let nr = 0; const neueSeite = (ms) => new Promise((r, x) => { const uhr = setTimeout(() => x(new Error("Die App hat sich im Browser nicht gemeldet")), ms); post.neu = () => { clearTimeout(uhr); post.neu = () => {}; r(); }; });
  const mach = (fn, arg) => new Promise((r, x) => { const id = ++nr, uhr = setTimeout(() => { post.offen.delete(id); x(new Error("Zeitüberschreitung in der Seite")); }, 400000); post.offen.set(id, (a) => { clearTimeout(uhr); a.e ? x(new Error("Seite: " + a.e.slice(0, 400))) : r(a.r); }); post.befehle.push({ id, code: `(${fn})(${JSON.stringify(arg === undefined ? null : arg)})` }); gib(); });
  return { info: "gesteuert über die Seite", goto: async (u) => { const da = neueSeite(120000), [c, ...a] = ZIEL.split(" "); const k = spawn(c, [...a, u], { stdio: "ignore", detached: true }); k.on("error", () => {}); k.unref(); await da; },
    reload: async () => { const da = neueSeite(120000); await mach(() => { setTimeout(() => location.reload(), 50); }); await da; }, eval: mach,
    tap: (sel) => mach((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: "center" }); e.click(); }, sel),
    type: (sel, text) => mach(([s, t]) => { const e = document.querySelector(s); e.focus(); if (!document.execCommand("insertText", false, t)) { e.value = t; e.dispatchEvent(new Event("input", { bubbles: true })); } }, [sel, text]),
    shot: async () => { throw new Error("kein Bild"); }, ende: async () => {} };
}

let d;
for (let versuch = 1; ; versuch++) {
  try { d = await { cdp, webdriver, seite }[ART](); await d.goto(URL_APP); break; } catch (e) { console.log(`Versuch ${versuch}: Browser nicht bereit – ${e.message}${e.cause ? " (" + (e.cause.code || e.cause.message) + ")" : ""}`); if (d) await d.ende().catch(() => {}); d = null; if (versuch >= 5) { console.log(`::error title=${NAME}: Browser ließ sich nicht starten (kein Fehler der App)::${e.message.replace(/\n/g, " ").slice(0, 300)}`); process.exit(3); } await warte(15000); }
}
console.log(`Prüfung: ${NAME} · ${d.info}`);

const bereit = async () => { for (let i = 0; i < 120; i++) { if (await d.eval(() => typeof S === "object" && typeof answerCheck === "function" && typeof window.vtCourse === "object" && document.querySelectorAll("button.mode-pill").length >= 30).catch(() => false)) return true; await warte(500); } return false; };
const horchen = () => d.eval(() => { if (typeof vtAnsicht === "function" && vtEinfach()) vtAnsicht("alle"); window.confirm = () => true; window.alert = () => {}; window.__fehler = []; addEventListener("error", (e) => window.__fehler.push(String(e.message))); addEventListener("unhandledrejection", (e) => window.__fehler.push(String((e.reason && e.reason.message) || e.reason))); });
const fehler = () => d.eval(() => { const b = document.getElementById("runtime-error-banner"), f = (window.__fehler || []).splice(0); if (b && !b.classList.contains("hidden")) f.push("Fehlerleiste: " + document.getElementById("runtime-error-text").textContent); return f.join(" | ").slice(0, 400); });
const ueben = () => d.eval(() => { try { closeModal(); } catch (_) {} const n = [...document.querySelectorAll("#app-nav button")].find((x) => x.innerText.trim() === "Üben"); if (n) n.click(); const a = [...document.querySelectorAll("button.mode-cat")].find((x) => x.innerText.trim() === "Alle"); if (a) a.click(); });
const breite = () => d.eval(() => document.scrollingElement.scrollWidth - document.documentElement.clientWidth);
async function schritt(name, fn) { try { await fn(); } catch (e) { note("FEHL", name, "Abbruch: " + String((e && e.message) || e).split("\n")[0].slice(0, 300)); } }

await schritt("Start", async () => {
  check(await bereit(), "App startet vollständig", await d.eval(() => `${document.title} · ${navigator.userAgent}`));
  await horchen(); await warte(1500);
  await d.eval(() => { const s = document.getElementById("splash"); if (s && s.offsetParent !== null) s.click(); }); await warte(1500);
  check(!(await fehler()), "Keine Fehlermeldung beim Start", await fehler());
  const zuBreit = [["Üben", await breite()]];
  for (const wo of ["uni", "course", "profile", "tests"]) { await d.eval((w) => window.vtCourse.open(w), wo); await warte(700); zuBreit.push([wo, await breite()]); }
  check(zuBreit.every((x) => x[1] <= 2), "Üben, Uni-Start, Lernpfad, Tests und Profil passen in die Breite", zuBreit.filter((x) => x[1] > 2).map((x) => `${x[0]}: ${x[1]} Pixel zu breit`).join(", "));
  const f = await fehler(); check(!f, "Keine Skriptfehler in den Bereichen", f);
});
await schritt("Antwort eintippen", async () => {
  await ueben(); await warte(500);
  await d.eval(() => [...document.querySelectorAll("button.mode-pill")].find((b) => /Schreiben/.test(b.innerText)).click()); await warte(900);
  const p = await d.eval(() => { const p = S.queue[S.idx]; return { id: makePairId(p), en: cleanSpeakableText(p.en), de: p.de, vorher: (srsMap[makePairId(p)] || {}).level || 0 }; });
  await d.type("#answer", p.en); await warte(300);
  const steht = await d.eval(() => document.getElementById("answer").value);
  check(steht === p.en, "Tastatureingabe kommt unverändert an", `„${steht}“`);
  await d.eval(() => [...document.querySelectorAll("#stage button")].find((x) => /Prüfen/i.test(x.innerText)).setAttribute("data-pruefen", "1"));
  await d.tap("[data-pruefen]"); await warte(700);
  const nach = await d.eval((id) => (srsMap[id] || {}).level || 0, p.id);
  check(nach > p.vorher, "Richtige Antwort wird gezählt", `„${p.de}“ → „${p.en}“, Stufe ${p.vorher} → ${nach}`);
  await warte(600); await d.reload(); await bereit(); await horchen();
  check((await d.eval((id) => (srsMap[id] || {}).level || 0, p.id)) === nach, "Lernstand bleibt nach dem Neuladen erhalten");
});
await schritt("Übungsmodi", async () => {
  await warte(1500); await d.eval(() => { const s = document.getElementById("splash"); if (s && s.offsetParent !== null) s.click(); }); await warte(1200);
  await ueben(); const n = await d.eval(() => document.querySelectorAll("button.mode-pill").length), schlecht = [];
  for (let i = 0; i < n; i++) {
    await ueben(); await warte(120);
    const name = await d.eval((i) => { const b = document.querySelectorAll("button.mode-pill")[i]; b.click(); return b.innerText.trim().replace(/\s+/g, " "); }, i); await warte(450);
    const leer = await d.eval(() => document.getElementById("stage").innerText.trim().length < 5), f = await fehler(), b = await breite();
    if (leer || f || b > 2) schlecht.push(`${name}: ${leer ? "leer " : ""}${f}${b > 2 ? ` ${b} Pixel zu breit` : ""}`);
  }
  check(n >= 30 && !schlecht.length, "Alle Übungsmodi öffnen fehlerfrei", schlecht.length ? schlecht.join(" · ").slice(0, 600) : n + " Modi");
});
await schritt("Selbsttest", async () => {
  await ueben();
  const r = await d.eval(() => { const t = performance.now(), a = runDiagnostics({ lang: "fresh" }).rows; return { n: a.length, s: Math.round((performance.now() - t) / 1000), rot: a.filter((x) => x.status === "fail").map((x) => `${x.name}: ${x.detail}`.slice(0, 200)), gelb: a.filter((x) => x.status === "warn").map((x) => x.name) }; });
  check(r.n > 40 && !r.rot.length, "Selbsttest samt Sprachprüfung ohne rote Zeilen", `${r.n} Zeilen in ${r.s} s${r.rot.length ? " · " + r.rot.join(" · ").slice(0, 600) : ""}`);
  if (r.gelb.length) note("INFO", "Gelbe Zeilen", r.gelb.join(", ").slice(0, 300));
});
await schritt("Sicherung", async () => {
  const r = await d.eval(() => { const vor = JSON.stringify(srsMap), n = Object.keys(srsMap).length, code = makeSyncCode(); for (const k of Object.keys(srsMap)) delete srsMap[k]; const leer = Object.keys(srsMap).length; const ok = restoreBackup(code); return { n, leer, ok: ok !== false, gleich: JSON.stringify(srsMap) === vor, nach: Object.keys(srsMap).length }; });
  check(r.n > 0 && r.leer === 0 && r.nach === r.n && r.gleich, "Sicherungscode stellt den Lernstand her", `${r.n} Wörter vorher, ${r.nach} nachher`);
});
await schritt("Sprachausgabe", async () => {
  const r = await d.eval(async () => {
    if (!("speechSynthesis" in window)) return { fehlt: 1 };
    for (let i = 0; i < 20 && !speechSynthesis.getVoices().length; i++) await new Promise((r) => setTimeout(r, 250));
    const v = speechSynthesis.getVoices(), zahl = (l) => v.filter((x) => x.lang.toLowerCase().startsWith(l)).length;
    return { en: zahl("en"), de: zahl("de") };
  });
  // Die App spricht (über denselben Weg wie die 🔊-Knöpfe)
  const app = (text, l) => d.eval(async ([text, l]) => {
    try {
      const n0 = window.vtTts.log.length; speech.unlock(); say(text, l, true);
      for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 250)); if (window.vtTts.log.slice(n0).some((x) => /fertig/.test(x.result))) break; }
      return window.vtTts.log.slice(n0).map((x) => x.voice + ": " + x.result).join(" | ") || "ohne Rückmeldung";
    } catch (e) { return "Skriptfehler: " + e; }
  }, [text, l]);
  // Gegenprobe: Kann das Gerät diese Sprache ohne die App sprechen?
  const geraet = (text, l) => d.eval(([text, l]) => new Promise((ok) => {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = l; u.onend = () => ok("fertig"); u.onerror = (e) => ok("Fehler: " + e.error); window.__u = u; setTimeout(() => speechSynthesis.speak(u), 200); setTimeout(() => ok("keine Rückmeldung"), 15000);
  }), [text, l]);
  check(!r.fehlt, "Sprachausgabe ist vorhanden");
  // Hat das Prüfgerät eine Stimme, muss die App den Text wirklich zu Ende sprechen lassen (Edge ohne Tonausgabe und iPhone ohne echten Fingertipp: nur Anzeige).
  // Klappt es nicht, entscheidet die Gegenprobe: Spricht das Gerät ohne die App, ist es ein Fehler der App. Kann es die Sprache gar nicht (Stimme lädt noch), wird bis zu viermal gewartet und dann nur angezeigt.
  if (!r.fehlt) for (const [l, name, text, lang, probe] of [["en", "Englisch", "Good morning", "en-GB", "Good day"], ["de", "Deutsch", "Guten Morgen", "de-DE", "Guten Tag"]]) {
    let log = await app(text, l), kann = "";
    check(!/^Skriptfehler/.test(log), `Vorlesen startet fehlerfrei (${name})`, /^Skriptfehler/.test(log) ? log : "");
    if (!r[l] || /Edge|iPhone/.test(NAME)) { note("INFO", `Stimme ${name}`, `${r[l]} Stimmen · ${log}`); continue; }
    for (let i = 0; i < 4 && !/fertig/.test(log); i++) {
      kann = await geraet(probe, lang); if (kann !== "fertig" && i < 3) await warte(PAUSE);
      log = await app(text, l); if (kann === "fertig") break;
    }
    if (/fertig/.test(log) || kann === "fertig") check(/fertig/.test(log), `${name} wird bis zum Ende vorgelesen`, `${r[l]} Stimmen · ${log}${kann === "fertig" ? " · ohne die App spricht das Gerät" : ""}`);
    else note("INFO", `Stimme ${name}`, `Das Prüfgerät kann ${name} gerade nicht sprechen, auch nicht ohne die App (${kann}) · ${log}`);
  }
  const wahl = await d.eval(() => { speech.loadVoices(); const n = (x) => String((x && x.lang) || "").replace("_", "-").toLowerCase(), v = window.speechSynthesis ? speechSynthesis.getVoices() : []; return { de: n(speech.selectedVoiceDe), en: n(speech.selectedVoiceEn), hatDe: v.some((x) => n(x) === "de-de"), hatEn: v.some((x) => n(x) === "en-gb") }; });
  check((!wahl.hatDe || wahl.de === "de-de") && (!wahl.hatEn || wahl.en === "en-gb"), "Gewählt sind Stimmen für Hochdeutsch und britisches Englisch, wenn vorhanden", `${wahl.de || "keine"}, ${wahl.en || "keine"}`);
  const sw = await d.eval(async () => { if (!("serviceWorker" in navigator)) return "vom Browser hier nicht angeboten"; const r = await Promise.race([navigator.serviceWorker.ready.then(() => "bereit"), new Promise((r) => setTimeout(() => r("nicht bereit nach 20 Sekunden"), 20000))]); return r; });
  note("INFO", "Offline-Dienst", sw);
  const f = await fehler(); check(!f, "Keine Skriptfehler", f);
});
try { fs.mkdirSync(path.join(ROOT, "ergebnis_bilder"), { recursive: true }); await ueben(); await warte(500); fs.writeFileSync(path.join(ROOT, "ergebnis_bilder", NAME.replace(/[^\wäöüß-]+/gi, "_") + ".png"), await d.shot()); } catch (_) {}
await d.ende(); server.close(); server.closeAllConnections();

const fails = results.filter((r) => r.status === "FEHL"), oks = results.filter((r) => r.status === "OK").length;
console.log(`\nErgebnis: ${oks} OK, ${fails.length} FEHL`);
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`### ${fails.length ? "❌" : "✅"} ${NAME} (${d.info})`, "", "| | Prüfung | Details |", "|---|---|---|", ...results.map((r) => `| ${{ OK: "✅", FEHL: "❌", INFO: "ℹ️" }[r.status]} | ${esc(r.name)} | ${esc(r.detail).slice(0, 400)} |`), ""].join("\n") + "\n");
if (process.env.GITHUB_ACTIONS) {
  console.log(`::notice title=${NAME}: ${oks} OK, ${fails.length} FEHL::${[d.info, ...results.map((r) => `${r.status} ${r.name}${r.detail ? " – " + r.detail.slice(0, 260) : ""}`)].join("%0A").replace(/\n/g, " ")}`);
  if (fails.length) { fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "ergebnis", `echt-${NAME.replace(/[^\w-]+/g, "_")}.md`), [`### ❌ ${NAME} (${d.info})`, "", ...fails.map((f) => `- **${f.name}**${f.detail ? ": " + f.detail.slice(0, 2000) : ""}`), ""].join("\n")); }
}
process.exit(fails.length ? 1 : 0);
