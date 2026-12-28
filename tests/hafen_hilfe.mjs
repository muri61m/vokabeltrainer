// Gemeinsame Hilfen für die Prüfungen von Harbour Street: kleiner Webserver für den ganzen Ordner, Browser mit nachgebauter Stimme, Aufgaben lösen.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), pw = createRequire(import.meta.url)("playwright");
const TYP = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".txt": "text/plain; charset=utf-8" };
export async function webserver() {
  const z = { aus: false, marke: "a", fehlt: [] };
  const srv = http.createServer((q, r) => { if (z.aus) return q.socket.destroy(); let rel = decodeURIComponent(new URL(q.url, "http://x").pathname); if (rel.endsWith("/")) rel += "index.html"; const f = path.join(ROOT, rel); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { z.fehlt.push(rel); r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYP[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache", ETag: `"${z.marke}"` }); fs.createReadStream(f).pipe(r); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); srv.unref(); z.basis = `http://127.0.0.1:${srv.address().port}/`; z.app = z.basis + "hafen/index.html"; return z;
}
/* Nachgebaute Sprachausgabe: merkt sich jeden Satz und ist nach wenigen Millisekunden fertig. art: "gut" | "stumm" (keine Stimme, kein Ton) | "ohne" (Browser ohne Sprachausgabe) */
export const stimme = (art) => {
  window.__gesagt = []; if (art === "ohne") { delete window.speechSynthesis; Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true }); try { delete Window.prototype.speechSynthesis; } catch {} return; }
  const liste = art === "stumm" ? [] : [{ name: "Test US", lang: "en-US", voiceURI: "us", localService: true }, { name: "Netz GB", lang: "en-GB", voiceURI: "netz", localService: false }, { name: "Test GB", lang: "en-GB", voiceURI: "gb", localService: true }, { name: "Deutsch", lang: "de-DE", voiceURI: "de", localService: true }];
  let zeit = 0; const S = { getVoices: () => liste, cancel() { clearTimeout(zeit); }, resume() {}, addEventListener() {}, speak(u) { window.__gesagt.push({ t: u.text, v: u.voice?.voiceURI, r: u.rate }); if (art === "stumm") return; u.onstart?.({}); zeit = setTimeout(() => u.onend?.({}), 5); } };
  Object.defineProperty(window, "speechSynthesis", { value: S, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
/* Löst die angezeigte Aufgabe über die echten Knöpfe. gut: richtig oder absichtlich falsch. Gibt die Art zurück oder "" am Ende der Übung. */
export const loese = (gut) => {
  if (!lauf) return ""; const q = lauf.aufgaben[lauf.i], K = (s) => document.querySelector(s), klick = (s) => { const k = typeof s === "string" ? K(s) : s; if (!k || k.disabled) throw new Error("Knopf fehlt: " + s + " bei " + q.art); k.click(); };
  if (q.art === "wahl") { const k = [...document.querySelectorAll(".auswahl button")], t = k.filter((x) => (x.querySelector("span").textContent === q.richtig) === gut); if (k.length !== q.opt.length + 1) throw new Error("Antwort fehlt"); klick(t[0]); }
  else if (q.art === "bau") { let w = steineVon(q.ziele[0]); if (!gut) { w = [...w].reverse(); if (w.join() === steineVon(q.ziele[0]).join() || pruefeText(w.join(" "), q.ziele).ok) w = [...w.slice(1), w[0]]; } for (const x of w) { const s = [...document.querySelectorAll(".steine .stein:not(.weg)")].find((b) => b.textContent === x); klick(s); } klick("#pruefe"); }
  else if (q.art === "tipp") { const f = K("#ein"); f.value = gut ? q.ziele[0] : "zzz qqq"; f.dispatchEvent(new Event("input", { bubbles: true })); klick("#pruefe"); }
  else if (q.art === "rolle") { for (let i = 0; i < 80 && !K("#weiter"); i++) klick(K("#zeig") || K("#passt") || K("#dran")); }
  const u = K(".unten"); if (["wahl", "bau", "tipp"].includes(q.art) && u.classList.contains("gut") !== gut) throw new Error(`Falsch gewertet: ${q.auftrag} ${q.frage || q.en} (${gut ? "richtige" : "falsche"} Antwort)`);
  const text = document.querySelector("#app").innerText; if (/undefined|NaN|\[object|\{\w:/.test(text)) throw new Error("Kaputte Anzeige: " + text.slice(0, 200)); klick("#weiter"); return q.art;
};
