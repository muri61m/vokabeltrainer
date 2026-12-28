// Liest Lektionen und Antwortprüfung aus hafen/index.html (Harbour Street), ohne die Seite zu öffnen. Wird von hafen_inhalt.mjs und der Sprachprüfung benutzt.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export function hafen(datei = path.join(ROOT, "hafen", "index.html")) {
  const roh = fs.readFileSync(datei, "utf8"), teile = [...roh.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]), app = teile[1], zwischen = (a, b) => app.slice(app.indexOf(a), app.indexOf(b));
  const quelle = teile[0] + app.slice(0, app.indexOf("/* ---------- 2 ")).replace('"use strict";', "") + zwischen("/* ---------- 4 ", "/* ---------- 5 ") + "\nreturn { LEKTIONEN, pruefeText, steineVon, mitLuecke, VERSION, STAND };";
  return { roh, ...new Function(quelle)() };
}
export const ohneFarbe = (t) => t.replace(/\{\w:([^}]*)\}/g, "$1").replace(/ (?='(?:d|ll|m|re|s|ve)\b)/g, ""), ohneHinweis = (t) => t.replace(/\s*\([^)]*\)$/, "");
