# VokabelTrainer · Englisch A1–C2

von **Murat Demircan**

Englisch lernen von A1 bis C2 mit Uni-Start – auf Deutsch erklärt, auch offline nutzbar.

**App öffnen:** https://muri61m.github.io/vokabeltrainer/

- **Als App installieren:** Android (Chrome) → Menü ⋮ → „App installieren“ · iPhone/iPad (Safari) → Teilen → „Zum Home-Bildschirm“ · PC (Chrome/Edge) → Installieren-Symbol in der Adressleiste.
- **Lernstand:** bleibt nur im Browser deines Geräts. Sicherung: ▶ Lernpfad → Profil → „Datei exportieren“; auf einem anderen Gerät dort „Sicherung laden“.
- **Online-Dienste:** Wörterbuch-Aussprache und Ersatzstimme sind aus, bis du sie unter ▶ Lernpfad → Profil → Stimmen & Audio einschaltest.
- **Kein Ton?** 🔊 Stimmen → „🩺 Ton-Check“: testet Signalton, englische und deutsche Stimme, zeigt die Hilfe für dein Gerät (Samsung/Android, iPhone, Windows, Mac) und erstellt einen Bericht zum Kopieren. Klappt eine ausgewählte Stimme nicht, nimmt die App automatisch die Standardstimme des Geräts.

## Automatische Prüfung

Bei jeder Änderung, jeden Montag und auf Knopfdruck (Reiter **Actions** → **Prüfung** → **Run workflow**) prüft GitHub die App in Chrome, als Samsung-Handy, in Firefox und mit der Safari-Technik (WebKit, auch als iPhone): Start, Uni-Start, Lernpfad, Bildschirmbreite, Selbsttest, Sprachausgabe (Englisch, Deutsch, Ausfälle der Stimme), Ton-Check, Speichern und Offline-Betrieb. Die Ergebnisse stehen in der Übersicht jedes Durchlaufs. Am Montag und auf Knopfdruck wird zusätzlich die Live-Seite geprüft.

Die Sprachausgabe wird dabei simuliert: geprüft wird, was die App an das Gerät schickt und wie sie auf Ausfälle reagiert. Ob ein bestimmtes Handy tatsächlich hörbar spricht, zeigt nur der Ton-Check auf dem Gerät selbst.

| Datei | Wozu |
|---|---|
| `index.html` | die App |
| `sw.js` | Offline-Betrieb und Updates im Hintergrund |
| `manifest.webmanifest` | Angaben für die Installation als App |
| `icon-*.png` | App-Symbole |
| `tests/pruefung.mjs` | automatische Prüfung (läuft auf GitHub) |
| `.github/workflows/pruefung.yml` | Zeitplan und Browser der Prüfung |
