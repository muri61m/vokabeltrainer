// Ergebnis der Zusatzprüfungen (Gegenprobe, Lernverlauf, Darstellung) auf GitHub sichtbar machen:
// Zusammenfassung im Lauf, Hinweise am Lauf und Fehlerliste für die automatische Meldung (siehe .github/workflows/pruefung.yml).
// zeilen: fertige Textzeilen, die mit „OK“, „FEHL“ oder „INFO“ beginnen. Außerhalb von GitHub passiert nichts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export function bericht(name, zeilen, ergebnis) {
  if (!process.env.GITHUB_ACTIONS) return;
  const fehl = zeilen.filter((z) => /^FEHL/.test(z)).map((z) => z.replace(/^FEHL\s*/, "")), sauber = (s) => String(s).replace(/\n/g, " ");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`### ${fehl.length ? "❌" : "✅"} ${name}`, "", ergebnis, "", ...zeilen.map((z) => "- " + sauber(z).replace(/^OK\s*/, "✅ ").replace(/^FEHL\s*/, "❌ ").replace(/^INFO\s*/, "ℹ️ ").slice(0, 600)), ""].join("\n") + "\n");
  console.log(`::notice title=${name}::${sauber(ergebnis).slice(0, 600)}`);
  if (!fehl.length) return;
  fs.mkdirSync(path.join(ROOT, "ergebnis"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "ergebnis", name.replace(/[^\wäöüß-]+/gi, "_") + ".md"), [`### ❌ ${name}`, "", ergebnis, "", ...fehl.slice(0, 60).map((f) => "- " + sauber(f).slice(0, 1500)), ""].join("\n"));
  for (const f of fehl.slice(0, 9)) console.log(`::error title=${name}::${sauber(f).slice(0, 400)}`);
}
