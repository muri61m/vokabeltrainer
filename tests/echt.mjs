// Prüfung in echten, fertig installierten Browsern (nicht in Test-Nachbauten): Safari auf dem Mac, Safari auf dem
// iPhone (Simulator von Apple), Edge auf Windows, Chrome auf Android (Emulator von Google).
// Geprüft werden alle drei Designs: zuerst der VokabelTrainer, dann der English Club (gelb/) und das HUD (gelb/index.html#hud), am Ende alle ohne Internet.
// Ohne Zusatzpakete: gesteuert wird über die Schnittstelle, die der Browser selbst mitbringt.
// Aufruf: node tests/echt.mjs <Name> webdriver <http://127.0.0.1:4444> '<capabilities als JSON>'
//         node tests/echt.mjs <Name> cdp <http://127.0.0.1:9222> [Adresse der App aus Sicht des Geräts, z. B. http://127.0.0.1:8123]
//         node tests/echt.mjs <Name> seite "<Befehl, der eine Adresse im Browser öffnet>"   (z. B. "xcrun simctl openurl GERÄT")
//           Ohne Fernsteuerung: Der Prüfserver hängt an die ausgelieferte Seite ein kleines Skript an, das die Prüfschritte
//           abholt und ausführt. Tippen und Eingeben sind dabei nachgestellt. Die Dateien selbst bleiben unverändert.
// Rückgabe: 0 = in Ordnung · 1 = Fehler in der App · 3 = Browser ließ sich nicht steuern oder antwortet nicht mehr (kein Fehler der App nachgewiesen)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [NAME, ART, ZIEL, EXTRA] = process.argv.slice(2);
if (!NAME || !/^(webdriver|cdp|seite)$/.test(ART) || !ZIEL) { console.error("Aufruf siehe Dateikopf"); process.exit(3); }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp" };
// Weg „seite“: Skript in der Seite holt Befehle ab (POST, damit der Offline-Dienst nichts zwischenspeichert) und schickt Ergebnisse zurück
// Geht unterwegs etwas verloren, wird es wiederholt: Die Seite meldet den letzten Befehl, der ankam, und schickt ihre Antwort, bis sie bestätigt ist
const HELFER = `<script>(async()=>{const ich=String(Math.random()),kurz=()=>new Promise(r=>setTimeout(r,500));let letzte=0;for(;;){try{const r=await fetch("/__befehl",{method:"POST",body:ich+" "+letzte});if(r.status===410)return;if(r.status!==200)continue;const b=await r.json();letzte=b.id;let a;try{a={r:await (0,eval)(b.code)}}catch(e){a={e:String((e&&e.stack)||e)}}for(let n=0;n<100;n++){try{if((await fetch("/__antwort",{method:"POST",body:JSON.stringify({id:b.id,...a})})).ok)break}catch(_){}await kurz()}}catch(_){await kurz()}}})()</` + `script>`;
const post = { wartend: null, befehle: [], offen: new Map(), unterwegs: null, seite: "", alt: new Set(), neu: () => {} };
const lies = (q) => new Promise((r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => r(b)); });
const gib = () => { if (post.wartend && post.befehle.length) { const s = post.wartend; post.wartend = null; s.writeHead(200, { "Content-Type": "application/json" }); s.end(JSON.stringify(post.unterwegs = post.befehle.shift())); } };
const seiteWeg = () => { if (post.seite) post.alt.add(post.seite); post.seite = ""; const u = post.unterwegs, o = u && post.offen.get(u.id); post.unterwegs = null; if (o) { post.offen.delete(u.id); o({ e: "Die Seite wurde neu geladen, bevor sie geantwortet hat" }); } };
const server = http.createServer(async (q, s) => {
  if (ART === "seite" && q.method === "POST") {
    const b = await lies(q);
    if (q.url === "/__befehl") {
      const [ich, letzte] = b.split(" ");
      if (post.alt.has(ich)) { s.writeHead(410); s.end(); return; }
      if (ich !== post.seite) { seiteWeg(); post.seite = ich; post.neu(); }
      else if (post.unterwegs && Number(letzte) < post.unterwegs.id) { post.befehle.unshift(post.unterwegs); post.unterwegs = null; } // kam nicht an
      if (post.wartend) { post.wartend.writeHead(204); post.wartend.end(); } post.wartend = s; setTimeout(() => { if (post.wartend === s) { post.wartend = null; s.writeHead(204); s.end(); } }, 20000); gib(); return;
    }
    if (q.url === "/__antwort") { const a = JSON.parse(b), o = post.offen.get(a.id); if (post.unterwegs && post.unterwegs.id === a.id) post.unterwegs = null; if (o) { post.offen.delete(a.id); o(a); } s.writeHead(204); s.end(); return; }
  }
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/^\/+/, "") || "index.html");
  if (!f.startsWith(ROOT + path.sep) || !TYPES[path.extname(f)] || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { "Content-Type": TYPES[path.extname(f)], "Cache-Control": "no-cache" });
  if (ART === "seite" && f.endsWith("index.html")) { const h = fs.readFileSync(f, "utf8"); s.end(h.includes("</head>") ? h.replace("</head>", () => HELFER + "</head>") : h.replace("</title>", () => "</title>" + HELFER)); return; } // der English Club schreibt kein </head>
  fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(Number(process.env.PORT_APP || 0), "127.0.0.1", r));
const BASIS = `http://127.0.0.1:${server.address().port}/`, URL_APP = BASIS + "index.html?direkt", URL_CLUB = BASIS + "gelb/index.html", URL_HUD = URL_CLUB + "#hud";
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

// Antwortet die Seite gar nicht mehr, ist jeder weitere Schritt sinnlos: Lauf beenden, der Ablauf auf GitHub startet den Simulator neu und beginnt von vorn
const GEDULD = Number(process.env.GEDULD || 240000);
const geraetWeg = () => { console.log(`::error title=${NAME}: Prüfgerät antwortet nicht mehr (kein Fehler der App nachgewiesen)::Seit ${Math.round(GEDULD / 1000)} Sekunden keine Antwort, zuletzt erledigt: ${results.length ? results[results.length - 1].name : "nichts"}`); process.exit(3); };
async function seite() {
  let nr = 0; const neueSeite = (ms) => new Promise((r, x) => { const uhr = setTimeout(() => x(new Error("Die App hat sich im Browser nicht gemeldet")), ms); post.neu = () => { clearTimeout(uhr); post.neu = () => {}; r(); }; });
  const mach = (fn, arg) => new Promise((r, x) => { const id = ++nr, uhr = setTimeout(geraetWeg, GEDULD); post.offen.set(id, (a) => { clearTimeout(uhr); a.e ? x(new Error("Seite: " + a.e.slice(0, 400))) : r(a.r); }); post.befehle.push({ id, code: `(${fn})(${JSON.stringify(arg === undefined ? null : arg)})` }); gib(); });
  const wechselt = (fn, arg) => mach(fn, arg).catch((e) => { if (!/neu geladen/.test(e.message)) throw e; }); // hier ist der Seitenwechsel gewollt
  return { info: "gesteuert über die Seite", goto: async (u) => { seiteWeg(); const da = neueSeite(120000), [c, ...a] = ZIEL.split(" "); const k = spawn(c, [...a, u], { stdio: "ignore", detached: true }); k.on("error", () => {}); k.unref(); await da; },
    reload: async () => { const da = neueSeite(120000); await wechselt(() => { setTimeout(() => location.reload(), 50); }); await da; }, eval: mach,
    wechsel: async (u) => { const da = neueSeite(120000); await wechselt((u) => { setTimeout(() => { location.href = u; }, 50); }, u); await da; },
    tap: (sel) => mach((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: "center" }); e.click(); }, sel),
    tapLink: async (sel) => { const da = neueSeite(120000); await wechselt((s) => { const e = document.querySelector(s); setTimeout(() => e.click(), 50); }, sel); await da; },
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
// Gegenprobe: Kann das Gerät diese Sprache ohne die App sprechen?
const geraet = (text, l) => d.eval(([text, l]) => new Promise((ok) => {
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = l; u.onend = () => ok("fertig"); u.onerror = (e) => ok("Fehler: " + e.error); window.__u = u; setTimeout(() => speechSynthesis.speak(u), 200); setTimeout(() => ok("keine Rückmeldung"), 15000);
}), [text, l]);
// NUR="English Club|Offline" prüft nur die Schritte, deren Name dazu passt (zum Ausprobieren)
async function schritt(name, fn) { if (process.env.NUR && !new RegExp(process.env.NUR).test(name)) return; try { await fn(); } catch (e) { note("FEHL", name, "Abbruch: " + String((e && e.message) || e).split("\n")[0].slice(0, 300)); } }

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
  const f = await fehler(); check(!f, "Keine Skriptfehler", f);
});
const bild = async (name) => { try { fs.mkdirSync(path.join(ROOT, "ergebnis_bilder"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "ergebnis_bilder", (NAME + name).replace(/[^\wäöüß-]+/gi, "_") + ".png"), await d.shot()); } catch (_) {} };
await ueben().catch(() => {}); await warte(500); await bild("");

// ---------- English Club (gelb/index.html) ----------
const wechsel = (u) => (d.wechsel || d.goto)(u);
const clubBereit = async () => { for (let i = 0; i < 120; i++) { if (await d.eval(() => typeof tonSeite === "function" && typeof listenWeg === "function" && !!document.querySelector(".bereiche")).catch(() => false)) return true; await warte(500); } return false; };
// Schreibt mit, ohne etwas zu ersetzen: jede Ansage (hat das Gerät sie wirklich zu Ende gesprochen?), die Lautstärke der Töne und Skriptfehler
const clubHorchen = () => d.eval(() => {
  window.confirm = () => true; window.alert = () => {}; window.__fehler = [];
  addEventListener("error", (e) => window.__fehler.push(String(e.message))); addEventListener("unhandledrejection", (e) => window.__fehler.push(String((e.reason && e.reason.message) || e.reason)));
  window.__gesagt = []; const Ansage = window.SpeechSynthesisUtterance;
  if (Ansage) window.SpeechSynthesisUtterance = function (t) {
    const u = new Ansage(t), z = { t, wie: "" }; window.__gesagt.push(z);
    u.addEventListener("start", (e) => { const v = e.utterance && e.utterance.voice; z.stimme = v ? v.name : "Standardstimme"; z.lang = v ? v.lang : ""; }); u.addEventListener("end", () => { z.wie = "fertig"; }); u.addEventListener("error", (e) => { z.wie = "Fehler: " + e.error; }); return u;
  };
  // Eigenes Tongerät zum Vergleich, beim selben ersten Fingertipp eingeschaltet: Bleibt auch das stumm, liegt es am Prüfgerät
  const Geraet = window.AudioContext || window.webkitAudioContext; window.__spitze = 0;
  if (Geraet) {
    addEventListener("click", () => { try { window.__probe = window.__probe || new Geraet(); window.__probe.resume(); } catch (_) {} }, true);
    const verbinde = AudioNode.prototype.connect; let messer = null;
    AudioNode.prototype.connect = function (z, ...rest) { if (this.context instanceof Geraet && z === this.context.destination) { if (!messer || messer.context !== this.context) { messer = this.context.createAnalyser(); messer.fftSize = 32768; } verbinde.call(this, messer); } return verbinde.call(this, z, ...rest); };
    // Das Messfenster ist 0,7 Sekunden lang: Android berechnet Ton in großen Stücken, ein kurzes Fenster würde Klänge verpassen
    setInterval(() => { if (!messer) return; const w = new Float32Array(32768); messer.getFloatTimeDomainData(w); for (const x of w) if (Math.abs(x) > window.__spitze) window.__spitze = Math.abs(x); }, 60);
  }
});
const clubFehler = () => d.eval(() => (window.__fehler || []).splice(0).join(" | ").slice(0, 400));
// Tippt einen sichtbaren Knopf mit diesem Text an, wenn ein Fenster offen ist, nur darin
const tippe = async (text) => {
  const da = await d.eval((text) => { document.querySelectorAll("[data-echt]").forEach((x) => x.removeAttribute("data-echt")); const b = [...(dlg.open ? dlg : document).querySelectorAll("button, summary")].find((x) => x.getClientRects().length && new RegExp(text, "i").test(x.innerText.trim())); if (b) b.setAttribute("data-echt", "1"); return !!b; }, text);
  if (!da) throw new Error(`Knopf „${text}“ fehlt`); await d.tap("[data-echt]"); await warte(500);
};
// Wartet, bis die App diese Texte zu Ende gesprochen hat (die App versucht es selbst ein zweites Mal)
const gehoert = (texte, ab = 0, ms = 14000) => d.eval(async ([texte, ab, ms]) => {
  const t0 = Date.now(), da = (t) => window.__gesagt.slice(ab).find((z) => z.t === t && z.wie === "fertig");
  // Sind alle Versuche beendet und kommt keiner mehr nach, lohnt das Warten nicht
  let n = -1, ruhig = 0; while (Date.now() - t0 < ms && !texte.every(da) && ruhig < 10) { await new Promise((r) => setTimeout(r, 200)); const z = window.__gesagt.slice(ab); ruhig = z.length && z.length === n && z.every((x) => x.wie) ? ruhig + 1 : 0; n = z.length; }
  return { ok: texte.every(da), log: window.__gesagt.slice(ab).map((z) => `„${z.t}“ ${z.stimme || "nicht gestartet"}: ${z.wie || "ohne Rückmeldung"}`).join(" | ").slice(0, 400) };
}, [texte, ab, ms]);
const stand = () => d.eval(() => window.__gesagt.length);
// Löst eine Ansage aus und verlangt, dass sie zu Ende gesprochen wird. Klappt es nicht, entscheidet die Gegenprobe ohne die App.
let stumm = false; // hat sich das Gerät schon einmal als stumm erwiesen, wird nicht noch einmal minutenlang gewartet
const ansage = async (name, tun, nochmal) => {
  let ab = await stand(), texte = await tun(), h = await gehoert(texte, ab), kann = "";
  const einmal = stumm || /iPhone/.test(NAME); // iPhone: ohne echten Fingertipp spricht Safari dort nie
  for (let i = 0; i < 4 && !h.ok; i++) {
    kann = await geraet("Good day", "en-GB"); if (kann !== "fertig" && !einmal) await warte(PAUSE);
    ab = await stand(); texte = await nochmal(); h = await gehoert(texte, ab); if (kann === "fertig" || einmal) break;
  }
  stumm = !h.ok && kann !== "fertig";
  if (h.ok || kann === "fertig") check(h.ok, name, h.log + (h.ok ? "" : " · ohne die App spricht das Gerät"));
  else note("INFO", name, `Das Prüfgerät spricht gerade gar nicht, auch nicht ohne die App (${kann}) · ${h.log}`);
};

await schritt("English Club: Start", async () => {
  await wechsel(URL_CLUB); check(await clubBereit(), "English Club startet vollständig", await d.eval(() => `Version ${NEU[0][0]} · ${words.length} Karten`)); await clubHorchen();
  check(await d.eval(() => dlg.open && /My day/.test(dlg.innerText)), "English Club: Beim ersten Start erscheint der Tagesplan");
  await tippe("^Los geht"); check(await d.eval(() => !dlg.open && document.querySelectorAll(".bereiche button").length === 3), "English Club: Ein Tipp auf „Los geht’s“ führt zur Startseite mit drei Reitern");
});
await schritt("English Club: Töne", async () => {
  const k = await d.eval(async () => {
    // Jeder Klang wird im Browser berechnet und gemessen. Das geht auch auf Geräten ohne Lautsprecher.
    const Rechner = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Rechner) return "fehlt"; const alt = [tonGeraet, tonBereit, tonEnde], out = {}; tonBereit = () => {};
    try { for (const art of Object.keys(KLANG)) { tonGeraet = new Rechner(1, 44100, 44100); tonEnde = 0; ton(art); const w = (await tonGeraet.startRendering()).getChannelData(0); let laut = 0, lang = 0; for (let i = 0; i < w.length; i++) { const x = Math.abs(w[i]); if (x > laut) laut = x; if (x > 0.005) lang = i / 44100; } out[art] = [Math.round(laut * 100) / 100, Math.round(lang * 100) / 100]; } } finally { [tonGeraet, tonBereit, tonEnde] = alt; }
    return out;
  });
  const w = typeof k === "object" ? Object.entries(k) : [];
  check(w.length === 6 && w.every(([, [laut, lang]]) => laut > 0.05 && laut <= 1 && lang > 0.03 && lang < 0.9), "English Club: Alle sechs Klänge sind hörbar laut und kurz", w.map(([n, [laut, lang]]) => `${n} ${laut} (${lang} s)`).join(", ") || k);
  // Vier echte Tipps auf den Titel, jeder muss klingen
  const spitzen = []; for (let i = 0; i < 4; i++) { await d.eval(() => { if (dlg.open) closeSheet(); }); await warte(900); await d.eval(() => { window.__spitze = 0; }); await d.tap(".titel .buch"); await warte(700); spitzen.push(await d.eval(() => Math.round(window.__spitze * 100) / 100)); }
  const m = await d.eval(async () => { const t = tonGeraet && tonGeraet.currentTime, q = window.__probe && window.__probe.currentTime; await new Promise((r) => setTimeout(r, 300)); return { auf: dlg.open && dlg.dataset.art === "werkzeug", app: tonGeraet ? tonGeraet.state : "keins", laeuft: !!tonGeraet && tonGeraet.currentTime > t, probe: !!window.__probe && window.__probe.currentTime > q, puffer: tonGeraet && tonGeraet.baseLatency, versteckt: document.hidden }; });
  check(m.auf, "English Club: Ein Tipp auf den Titel öffnet das Menü");
  const klang = m.laeuft && spitzen.every((x) => x > 0.02), text = `Tongerät ${m.app}, gemessen ${spitzen.join(" / ")}${m.puffer ? `, Puffer ${Math.round(m.puffer * 1000)} ms` : ""}${m.versteckt ? ", Seite im Hintergrund" : ""}`;
  if (klang || m.probe) check(klang, "English Club: Jeder Fingertipp klingt wirklich", text + (m.laeuft ? "" : " · ohne die App läuft das Tongerät"));
  else note("INFO", "English Club: Ton beim Tippen", `Auf diesem Prüfgerät läuft kein Tongerät, auch nicht ohne die App · ${text}`);
});
await schritt("English Club: Stimme", async () => {
  if (!await d.eval(() => dlg.open)) await d.eval(() => werkzeuge());
  await tippe("Stimme und Ton");
  const s = await d.eval(() => { const a = enStimmen(), v = besteStimme(), b = $("#stimmWahl"); return { zahl: a.length, liste: b ? b.options.length - 1 : 0, wahl: v ? `${v.name} (${v.lang}${v.localService === false ? ", online" : ""})` : "Standardstimme", gb: !a.some((x) => x.localService !== false && /^en[-_]GB/i.test(x.lang)) || /^en[-_]GB/i.test(v.lang), da: dlg.dataset.art === "stimme" }; });
  check(s.da && s.zahl === s.liste, "English Club: „Stimme und Ton“ zeigt alle englischen Stimmen des Geräts", `${s.zahl} Stimmen`); check(s.gb, "English Club: Hat das Gerät eine britische Stimme, ist sie gewählt", s.wahl);
  const probe = async () => { await d.eval(() => { if (!(dlg.open && dlg.dataset.art === "stimme")) tonSeite(); }); await tippe("Probe anhören"); return ["Welcome to the English Club!"]; };
  await ansage("English Club: „Probe anhören“ wird bis zum Ende gesprochen", probe, probe);
  await d.eval(() => { stopAudio(); closeSheet(); });
  const lang = ["This is the first sentence.", "Here comes the second one.", "And this is the last sentence."];
  const mehr = async () => { await d.eval((t) => speak(t), lang.join(" ")); return lang; };
  await ansage("English Club: Ein längerer Text wird Satz für Satz ganz vorgelesen", mehr, mehr);
});
await schritt("English Club: Karteikarten", async () => {
  await d.eval(() => { stopAudio(); if (dlg.open) closeSheet(); home(0); }); await warte(300);
  await d.tap('main [onclick="setup(0)"]'); await warte(500);
  const karte = () => d.eval(() => { const w = round.a[round.i]; return { sagt: hoerText(w), en: w[0], de: w[1], i: round.i, text: document.querySelector(".card").innerText }; });
  // Automatisches Vorlesen: Das Wort muss kommen, ohne dass jemand den Lautsprecher antippt
  let k; const ab = await stand();
  await ansage("English Club: Das Wort auf der Karte wird von allein vorgelesen", async () => { await tippe("^Los geht"); k = await karte(); return [k.sagt]; }, async () => { await d.eval(() => { stopAudio(); }); await warte(300); await d.eval(() => ask()); return [k.sagt]; });
  check(k.text.includes(k.en) && !k.text.includes(k.de), "English Club: Die Karte zeigt Englisch, die Lösung noch nicht", k.en);
  const zuFrueh = await d.eval((ab) => window.__gesagt.slice(ab).map((z) => z.t), ab); check(zuFrueh.length > 0 && zuFrueh.every((t) => t === k.sagt || t === "Good day"), "English Club: Vor dem Umdrehen kommt nur das englische Wort", zuFrueh.join(", "));
  await d.tap(".card"); await warte(600); const h = await karte(); check(h.i === k.i && h.text.includes(k.de), "English Club: Ein Tipp auf die Karte zeigt die Lösung", `${k.en} = ${k.de}`);
  await tippe("Gewusst"); const n = await karte(); check(n.i === k.i + 1 && n.en !== k.en, "English Club: „Gewusst“ führt zur nächsten Karte", n.en);
  const f = await clubFehler(); check(!f, "English Club: Keine Skriptfehler bei Ton, Stimme und Karten", f);
});
await schritt("English Club: Antwort eintippen", async () => {
  const w = await d.eval(() => { stopAudio(); configure(0, 1, 1); test = 1; start("", 0, all(0).filter((w) => /^[a-z]{4,}$/.test(w[0])).slice(0, 3)); const w = round.a[0]; return { en: w[0], de: w[1], phase: card(w).level }; }); await warte(500);
  await d.type("#entry", w.en); await warte(300); check((await d.eval(() => $("#entry").value)) === w.en, "English Club: Tastatureingabe kommt unverändert an", `„${w.en}“`);
  await d.tap("form .primary"); await warte(600);
  const r = await d.eval(() => ({ text: $("#feedback").innerText, phase: card(round.a[0]).level })); check(/Richtig!/.test(r.text) && r.phase === w.phase + 1, "English Club: Richtige Antwort wird gezählt", `„${w.de}“ → „${w.en}“, Phase ${w.phase} → ${r.phase}`);
  await tippe("^Weiter"); await d.type("#entry", "zzz"); await warte(200); await d.tap("form .primary"); await warte(500); check(/Noch einmal üben/.test(await d.eval(() => $("#feedback").innerText)), "English Club: Falsche Antwort wird als falsch erkannt");
  await d.reload(); await clubBereit(); await clubHorchen(); check((await d.eval((en) => { const w = all(0).find((x) => x[0] === en); return card(w).level; }, w.en)) === r.phase, "English Club: Lernstand bleibt nach dem Neuladen erhalten");
});
const alleAnsichten = async (name) => {
  const r = await d.eval(async () => {
    const out = { ansichten: 0, uebungen: 0, funde: [] }, ruhe = () => new Promise((r) => setTimeout(r, 25)); ansage.auto = false; if (dlg.open) closeSheet();
    const sieh = async (n) => { await ruhe(); const s = document.scrollingElement, t = dlg.open ? dlg : main; if (s.scrollWidth > document.documentElement.clientWidth + 2) out.funde.push(`${n}: ${s.scrollWidth - document.documentElement.clientWidth} Pixel zu breit`); if (dlg.open && dlg.scrollWidth > dlg.clientWidth + 2) out.funde.push(`${n}: Fenster zu breit`); if (t.innerText.trim().length < 20) out.funde.push(`${n}: leer`); const kaputt = t.innerText.match(/.{0,30}(undefined|\bNaN\b|Invalid Date|\[object|UNDEFINED|\bNAN\b|INVALID DATE|\[OBJECT).{0,30}/); if (kaputt) out.funde.push(`${n}: ${kaputt[0]}`); };
    const S = { Vokabeln: () => home(0), Grammatik: () => home(1), "Eigene Listen": () => home(2), Buchauswahl: buch, Menü: werkzeuge, "Stimme und Ton": tonSeite, Tagesplan: plan, Praxis: praxis, Paket: () => pack(-2), Lautstudio: studio, Hörtest: () => { lautStart(); lautAntwort(0); }, Lernstand: () => lernstand(0), Profil: profile, Tiere: tiere, Kurs: kurs, Bestenliste: () => rank(0), Podium: () => rank(1), Kategorien: () => rank(2), Duelle: () => rank(3), Pokale: pokale, Album: album, Regal: () => sammeln(29), Schulhof: yard, Lernweg: pathway, Wörterbuch: searchPage, "Alle Themen": alleThemen, Regel: () => rule(0), Kapitel: () => setup(0), Wörterliste: () => { setup(0); wortListe(); }, Kleiderschrank: () => closet(), Boutique: () => boutique(0), Mode: () => boutique(1), Schatztruhen: () => truhen(), Modenschau: () => modenschau() };
    for (const [n, fn] of Object.entries(S)) { if (dlg.open) closeSheet(); try { fn(); await sieh(n); } catch (e) { out.funde.push(`${n}: ${e.message}`); } out.ansichten++; } if (dlg.open) closeSheet();
    const lv = level(); for (let i = 0; i < 6; i++) { setLevel(i); home(0); await sieh("Stufe " + levels[i]); out.ansichten++; } setLevel(lv);
    // Jede Übungsart einmal, je mit einer richtigen und einer falschen Antwort
    for (const [n, m, r2, k, t] of [...PACK.map((x) => [x[0], x[2], x[3], x[4], x[5] % 2]), ["Speed", 2, 0, 0, 0], ["Lautschrift", 3, 0, 0, 0], ["Lückensatz", 6, 0, 0, 0], ["Lückensatz schreiben", 6, 0, 0, 1]]) {
      try {
        configure(2, m, r2); kind = k; test = t; start("", 4); await sieh(n); const vor = round.correct;
        if (m === 4) { const l = document.querySelectorAll("main button").length; if (l < 8) out.funde.push(`${n}: zu wenige Paare`); }
        else if (m === 2) tempoWertung(true);
        else if (m === 0) { ask(true); await sieh(n + " Rückseite"); answer(true); answer(false); }
        else for (const gut of [true, false]) {
          if ($("#entry")) { $("#entry").value = gut ? round.answer : "zzz"; typed(); } else { const b = [...document.querySelectorAll(".options button")], i = round.opts.findIndex((v) => (v === round.answer) === gut); b[i].click(); }
          await sieh(n + " Antwort"); if (!(gut ? /Richtig!/i : /Noch einmal üben/i).test($("#feedback").innerText)) out.funde.push(`${n}: ${gut ? "richtige" : "falsche"} Antwort falsch gewertet`); if (gut && round.correct !== vor + 1) out.funde.push(`${n}: nicht gezählt`); next(); await ruhe();
        }
      } catch (e) { out.funde.push(`${n}: ${e.message}`); } out.uebungen++;
    }
    clearInterval(timer); home(0); ansage.auto = true; return out;
  });
  const f = await clubFehler(); check(!r.funde.length && !f, `${name}: Alle Ansichten und Übungen funktionieren und passen in die Breite`, [...r.funde, f].filter(Boolean).join(" · ").slice(0, 700) || `${r.ansichten} Ansichten, ${r.uebungen} Übungsarten`);
};
await schritt("English Club: Ansichten und Übungen", () => alleAnsichten("English Club"));
await bild(" English Club");
// Eigene Liste aus einem Link: im VokabelTrainer bestätigen, danach steht sie in beiden Apps. Die Liste ist erfunden.
await schritt("Eigene Liste aus einem Link", async () => {
  const text = "\ufeffListe\tEinheit\tKapitel\tEnglisch\tDeutsch\r\n" + [["lamp", "die Lampe"], ["spoon", "der Löffel"], ["bridge", "die Brücke"], ["to climb", "klettern"], ["quiet", "still; ruhig; leise"], ["umbrella", "der Regenschirm"]].map((x) => ["Testbuch 1", "Unit 1", "Station 1", ...x].join("\t")).join("\r\n");
  await wechsel(URL_APP + "#liste=" + zlib.deflateRawSync(Buffer.from(text), { level: 9 }).toString("base64url")); let da = false;
  for (let i = 0; i < 60 && !da; i++) { da = await d.eval(() => !!document.querySelector("#li-ja button")).catch(() => false); if (!da) await warte(500); }
  check(da, "Link mit einer Liste fragt zuerst nach", da ? "" : await d.eval(() => (document.getElementById("li-msg") || {}).textContent || "keine Rückfrage")); if (!da) return;
  await horchen(); check(await d.eval(() => !location.hash), "Die Liste steht danach nicht mehr in der Adresse");
  await d.eval(() => [...document.querySelectorAll("#li-ja button")].find((b) => /^Laden/i.test(b.innerText.trim())).setAttribute("data-laden", "1")); await d.tap("[data-laden]"); await warte(800);
  const f = await fehler(); check(!f && await d.eval(() => /Testbuch 1/.test(localStorage.getItem("englishclub_listen_v1") || "")), "Ein Tipp auf „Laden“ speichert die Liste", f);
  await wechsel(URL_CLUB); await clubBereit(); await clubHorchen(); const c = await d.eval(() => { if (dlg.open) closeSheet(); home(2); return document.querySelector("main").innerText; });
  check(/Testbuch 1/.test(c) && /6 Karten/.test(c), "English Club: Die Liste aus dem VokabelTrainer ist da", c.replace(/\s+/g, " ").slice(0, 160));
  const u = await d.eval(() => { setup(baum[0].id); start(); const t = document.querySelector("main").innerText, w = round.a[0]; stopAudio(); return { ok: t.includes(w[0]) && round.a.length === 6, w: w[0] }; }); const g = await clubFehler(); check(u.ok && !g, "English Club: Die eigene Liste lässt sich üben", g || u.w);
});
// ---------- Design „HUD“: dieselbe App als Cockpit, geöffnet über die Auswahl wie von Hand ----------
await schritt("HUD: Auswahl und Start", async () => {
  await wechsel(URL_CLUB); await clubBereit();
  const g = await d.eval(() => { p.daily = 64; p.points = 1234; save(); return { punkte: fmt(p.points), gelernt: fmt(scope().filter(learnt).length), gelb: !HUD && !document.querySelector(".cockpit, #hudSzene") && getComputedStyle(document.querySelector("header")).backgroundColor === "rgb(255, 204, 0)" }; });
  check(g.gelb, "Der English Club bleibt gelb, wenn das HUD nicht gewählt ist");
  await wechsel(BASIS + "index.html"); let a = {};
  for (let i = 0; i < 60 && !a.fertig; i++) { await warte(500); a = await d.eval(() => { const x = [...document.querySelectorAll("#auswahl a")], b = [...document.querySelectorAll("#auswahl img")]; return { zahl: x.length, bilder: b.filter((y) => y.complete && y.naturalWidth > 0).length, breit: document.querySelector("#auswahl") ? document.querySelector("#auswahl").scrollWidth - document.querySelector("#auswahl").clientWidth : 0, fertig: x.length > 0 && b.every((y) => y.complete) }; }).catch(() => ({})); }
  check(a.zahl === 3 && a.bilder === 3 && a.breit <= 2, "Die Auswahl zeigt alle drei Designs mit Bild", `${a.zahl} Fenster, ${a.bilder} Bilder`);
  await (d.tapLink || d.tap)('#auswahl [data-design="hud"]'); check(await clubBereit() && await d.eval(() => HUD && !!document.querySelector(".cockpit")), "HUD startet aus der Auswahl", await d.eval(() => `Version ${NEU[0][0]}`)); await clubHorchen();
  const s = await d.eval(async () => {
    const t0 = Date.now(); while (Date.now() - t0 < 12000 && (document.querySelector("#hudStart") || document.documentElement.classList.contains("hudBoot"))) await new Promise((r) => setTimeout(r, 200));
    if (dlg.open) closeSheet(); await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]);
    const f = [...document.fonts].filter((x) => /Orbitron|Rajdhani/.test(x.family)), ecke = getComputedStyle(document.querySelector(".cockpit .primary")), grund = getComputedStyle(document.documentElement).backgroundColor;
    return { start: !document.querySelector("#hudStart") && !document.documentElement.classList.contains("hudBoot"), da: ["Orbitron", "Rajdhani"].every((n) => f.some((x) => x.family.includes(n) && x.status === "loaded")) && !f.some((x) => x.status === "error"), schrift: f.map((x) => `${x.family.replace(/"/g, "")} ${x.weight}: ${x.status}`).join(", "),
      ecken: CSS.supports("corner-shape", "bevel") ? "corner-shape" : /^polygon/.test(ecke.clipPath || ecke.webkitClipPath) ? "clip-path" : "", grund, kopf: getComputedStyle(document.querySelector("header")).backgroundColor,
      an: document.querySelectorAll(".cockpit .spule.an").length, spulen: document.querySelectorAll(".cockpit .spule").length, z: document.querySelector(".cockpit .z").textContent, mitte: document.querySelector(".mitte").innerText.replace(/\s+/g, " ") };
  });
  check(s.start, "HUD: Das Startbild verschwindet von allein"); check(s.da, "HUD: Beide eingebetteten Schriften sind geladen", s.schrift);
  check(s.grund === "rgb(2, 8, 19)" && !/255, 204, 0/.test(s.kopf) && s.ecken, "HUD: Dunkles Cockpit mit schrägen Ecken", s.ecken || "Ecken nicht geschnitten");
  const zahl = (x) => new RegExp(`(^|\\D)${x.replace(/\./g, "\\.")}(\\D|$)`);
  check(s.an === 6 && s.spulen === 10 && s.z === "64" && zahl(g.punkte).test(s.mitte) && zahl(g.gelernt).test(s.mitte), "HUD: Der Reaktor zeigt den Lernstand des English Club", `64 von 100: ${s.an} von ${s.spulen} Spulen · ${s.mitte}`);
});
// Was steht wirklich auf dem Bildschirm? Alles außer der Szene wird kurz versteckt, dann zählen die hellen Punkte im Bildschirmfoto. Der Speicher einer Zeichenfläche allein beweist nichts: Auf Android war er gefüllt, zu sehen war nichts.
const schirm = async (art) => {
  await d.eval(async (art) => {
    let s = document.getElementById("pruefStil"); if (!s) { s = document.createElement("style"); s.id = "pruefStil"; document.head.append(s); }
    s.textContent = art === "aus" ? "" : `html{background:#000!important;overflow:hidden!important}body{background:none!important}body::before,body::after{display:none!important}body *{visibility:hidden!important}${art === "szene" ? "body #hudSzene" : "body #pruefFlaeche"}{visibility:visible!important}`;
    document.getElementById("pruefFlaeche")?.remove(); if (!/^eigen/.test(art)) return;
    // Gegenprobe ohne die App: eine eigene, gleich große Zeichenfläche mit 200 Linien je Bild, von der Grafikkarte („eigen“) oder vom Prozessor gemalt („eigen Prozessor“)
    const x = document.createElement("canvas"), y = x.getContext("2d", { willReadFrequently: /Prozessor/.test(art) }); x.id = "pruefFlaeche"; x.width = innerWidth; x.height = innerHeight; x.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:-1"; document.body.prepend(x);
    const malen = () => { if (!x.isConnected) return; y.strokeStyle = "rgba(0,240,255,.6)"; y.clearRect(0, 0, x.width, x.height); for (let i = 0; i < 200; i++) { y.beginPath(); y.moveTo(0, i * 3); y.lineTo(x.width, i * 4); y.stroke(); } requestAnimationFrame(malen); }; malen();
  }, art);
  if (art === "aus") return 0;
  await warte(/^eigen/.test(art) ? 4000 : 1500);
  return d.eval(async (b) => {
    const i = new Image(); i.src = "data:image/png;base64," + b; await i.decode(); const x = document.createElement("canvas"); x.width = i.naturalWidth; x.height = i.naturalHeight; const g = x.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const w = g.getImageData(0, 0, x.width, x.height).data; let n = 0; for (let k = 0; k < w.length; k += 4) if (w[k] + w[k + 1] + w[k + 2] > 90) n++; return n;
  }, (await d.shot()).toString("base64"));
};
await schritt("HUD: Szene", async () => {
  const s = await d.eval(async () => {
    const c = document.getElementById("hudSzene"), ruhe = (ms) => new Promise((r) => setTimeout(r, ms)); if (!c) return { fehlt: true }; if (dlg.open) closeSheet(); home(0); await ruhe(400);
    // Jedes neue Bild beginnt mit einmal Löschen: So lässt sich zählen, wie flüssig die Szene läuft. Bei „Bewegung reduzieren“ malt sie nur nach einer Größenänderung.
    const P = CanvasRenderingContext2D.prototype, alt = [P.clearRect, P.stroke]; let n = 0, m = 0; P.clearRect = function (...a) { if (this.canvas === c) n++; return alt[0].apply(this, a); }; P.stroke = function (...a) { if (this.canvas === c) m++; return alt[1].apply(this, a); };
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches, t0 = performance.now(); await ruhe(2000); while (!still && n < 3 && performance.now() - t0 < 15000) await ruhe(500); const rate = Math.round((n * 10000) / (performance.now() - t0)) / 10; if (still) dispatchEvent(new Event("resize")); await ruhe(100); [P.clearRect, P.stroke] = alt;
    return { bilder: n, striche: Math.round(m / Math.max(1, n)), rate, still, versteckt: document.hidden };
  });
  if (s.fehlt) return check(false, "HUD: Die Szene im Hintergrund ist da");
  if (s.versteckt) return note("INFO", "HUD: Szene", "Die Seite liegt auf diesem Prüfgerät im Hintergrund, dort pausiert die Szene");
  // Zuerst der Bildschirm: Das Auslesen im nächsten Schritt würde den Fehler von Android verdecken
  let zu = null, eigen = 0; try { const leer = await schirm("nichts"); zu = (await schirm("szene")) - leer; for (const art of ["eigen", "eigen Prozessor"]) if (zu <= 300 && eigen <= 300) eigen = (await schirm(art)) - leer; } catch (e) { if (!/kein Bild/.test(e.message)) throw e; } finally { await schirm("aus").catch(() => {}); }
  const l = await d.eval(async () => {
    const c = document.getElementById("hudSzene"), ruhe = (ms) => new Promise((r) => setTimeout(r, ms)), lies = () => { try { const w = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let m = 0, q = 0; for (let i = 3; i < w.length; i += 4) if (w[i]) { m++; q = (q * 31 + i + w[i]) % 1e9; } return [m, q]; } catch (e) { return null; } };
    const alle = []; for (let i = 0; i < 8; i++) { alle.push(lies()); await ruhe(400); } return { lesbar: alle.every((x) => x), punkte: Math.max(...alle.map((x) => (x ? x[0] : 0))), arten: new Set(alle.filter((x) => x && x[0] > 500).map((x) => x[1])).size };
  });
  const text = `${s.striche} Striche je Bild, ` + (s.still ? "steht still, weil das Gerät keine Bewegung wünscht" : `${String(s.rate).replace(".", ",")} Bilder je Sekunde`), blind = zu !== null && zu <= 300 && eigen <= 300;
  check(s.striche > 100 && (s.still ? s.bilder === 1 : s.bilder > 1), "HUD: Die Szene im Hintergrund wird gezeichnet", text);
  if (blind) note("INFO", "HUD: Szene auf dem Bildschirm", "Dieses Prüfgerät zeigt gar keine Zeichenflächen an, auch nicht ohne die App");
  else check(zu === null ? l.punkte > 500 : zu > 300, "HUD: Die Szene ist auf dem Bildschirm zu sehen", zu === null ? `${l.punkte} Punkte im Speicher, ein Bildschirmfoto gibt es auf diesem Weg nicht` : `${zu} helle Punkte${zu <= 300 ? `, bei einer Zeichenfläche ohne die App ${eigen}` : ""}`);
  if (l.lesbar) check(s.still ? l.arten === 1 : l.arten > 1, s.still ? "HUD: Bei „Bewegung reduzieren“ steht die Szene still" : "HUD: Die Szene bewegt sich", `${l.arten} verschiedene Bilder`);
  else if (blind) note("INFO", "HUD: Bewegung der Szene", "Dieses Prüfgerät kann Zeichenflächen nicht auslesen"); else check(false, "HUD: Die Szene bewegt sich", "Zeichenfläche nicht lesbar");
});
await schritt("HUD: Lagebericht", async () => {
  await d.eval(() => { stopAudio(); if (dlg.open) closeSheet(); home(0); }); await warte(1900); let puls = false;
  const tun = async () => { await d.tap(".kern2"); const r = await d.eval(() => [document.querySelector(".kern2").classList.contains("spricht"), hudBericht.split(/(?<=[.!?])\s+/)]); puls = puls || r[0]; return r[1]; };
  await ansage("HUD: Ein Tipp auf den Reaktor liest den Lagebericht ganz vor", tun, tun); check(puls, "HUD: Der Reaktor pulsiert beim Vorlesen");
  let aus = false; for (let i = 0; i < 50 && !aus; i++) { aus = await d.eval(() => !document.querySelector(".kern2.spricht")); if (!aus) await warte(500); } check(aus, "HUD: Danach hört das Pulsieren auf");
});
await schritt("HUD: Karten und Antworten", async () => {
  await d.eval(() => { stopAudio(); ansage.auto = false; setLevel(0); home(0); }); await warte(300);
  await d.tap(".konsole button:nth-child(3)"); await warte(500); const st = await d.eval(() => ({ n: level(), an: document.querySelector(".konsole .on").innerText.trim().slice(0, 2) })); check(st.n === 2 && st.an === "B1", "HUD: Ein Tipp in der Konsole wechselt die Stufe", st.an);
  await d.tap(".konsole button:nth-child(1)"); await warte(500); await d.tap('main [onclick="setup(0)"]'); await warte(500); await tippe("^Los geht");
  const karte = () => d.eval(() => { const w = round.a[round.i]; return { en: w[0], de: w[1], i: round.i, text: document.querySelector(".card").innerText }; }), k = await karte();
  await d.tap(".card"); await warte(600); const h = await karte(); check(k.text.includes(k.en) && !k.text.includes(k.de) && h.i === k.i && h.text.includes(k.de), "HUD: Ein Tipp dreht die Karte um", `${k.en} = ${k.de}`);
  await tippe("Gewusst"); check((await karte()).i === k.i + 1, "HUD: „Gewusst“ führt zur nächsten Karte");
  const w = await d.eval(() => { stopAudio(); configure(0, 1, 1); test = 1; start("", 0, all(0).filter((w) => /^[a-z]{4,}$/.test(w[0])).slice(3, 6)); const w = round.a[0]; return { en: w[0], de: w[1], phase: card(w).level }; }); await warte(500);
  await d.type("#entry", w.en); await warte(300); await d.tap("form .primary"); await warte(700);
  const r = await d.eval(() => ({ text: $("#feedback").innerText, phase: card(round.a[0]).level })); check(/Richtig!/i.test(r.text) && r.phase === w.phase + 1, "HUD: Eingetippte Antwort wird gezählt", `„${w.de}“ → „${w.en}“, Phase ${w.phase} → ${r.phase}`);
  await tippe("^Weiter"); await d.type("#entry", "zzz"); await warte(200); await d.tap("form .primary"); await warte(600); check(/Noch einmal üben/i.test(await d.eval(() => $("#feedback").innerText)), "HUD: Falsche Antwort wird als falsch erkannt");
  await d.reload(); await clubBereit(); await clubHorchen(); check(await d.eval((en) => HUD && !!document.querySelector(".cockpit") && card(all(0).find((x) => x[0] === en)).level, w.en) === r.phase, "HUD: Nach dem Neuladen sind Cockpit und Lernstand wieder da");
});
await schritt("HUD: Ansichten und Übungen", async () => { await d.eval(() => { if (dlg.open) closeSheet(); }); await alleAnsichten("HUD"); });
await d.eval(() => { stopAudio(); if (dlg.open) closeSheet(); home(0); scrollTo(0, 0); }).catch(() => {}); await warte(2500); await bild(" HUD");
// Alle Designs ohne Internet: Der Prüfserver wird wirklich abgeschaltet
await schritt("Offline", async () => {
  const sw = await d.eval(async () => {
    if (!("serviceWorker" in navigator)) return { fehlt: "vom Browser hier nicht angeboten" };
    const r = await Promise.race([navigator.serviceWorker.ready.then(() => "bereit"), new Promise((r) => setTimeout(() => r(""), 25000))]); if (!r) return { nicht: await navigator.serviceWorker.register("../sw.js").then((x) => `installiert: ${!!x.installing}, wartet: ${!!x.waiting}, aktiv: ${!!x.active}`, (e) => String(e)) };
    return { da: (await Promise.all(["../index.html", "./index.html", "../auswahl/hud.webp"].map((u) => caches.match(new URL(u, location.href).href)))).every(Boolean), aktiv: !!navigator.serviceWorker.controller };
  });
  if (sw.fehlt) return note("INFO", "Offline-Dienst", sw.fehlt);
  check(sw.da, "Offline-Dienst hat beide Apps gespeichert", sw.nicht || ""); if (!sw.da) return;
  if (ART === "seite") return note("INFO", "Offline-Start", "Hier nicht prüfbar: Die Steuerung braucht den Prüfserver.");
  await d.eval(() => window.stopAudio && stopAudio()); server.close(); server.closeAllConnections(); await warte(500);
  await d.goto(URL_CLUB).catch(() => {}); check(await clubBereit(), "English Club startet ohne Internet", await d.eval(() => `Version ${NEU[0][0]} · ${listen.length} eigene Liste`).catch((e) => e.message));
  await d.goto(URL_APP).catch(() => {}); check(await bereit(), "VokabelTrainer startet ohne Internet");
  await d.goto(URL_HUD).catch(() => {}); check(await clubBereit() && await d.eval(async () => { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]); return HUD && !!document.querySelector(".cockpit") && [...document.fonts].some((x) => /Orbitron/.test(x.family) && x.status === "loaded"); }), "HUD startet ohne Internet, samt Schriften");
});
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
