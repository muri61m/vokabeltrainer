# Automatische Korrektur von Inhaltsfehlern

Diese Datei ist die feste Arbeitsanweisung für die tägliche automatische Korrektur, eine geplante Claude-Aufgabe von Murat Demircan.
Sie läuft jeden Tag nach der GitHub-Prüfung. Sie korrigiert Fehler im **Lerninhalt** und veröffentlicht direkt, aber nur nach **doppelter Kontrolle**.
Danach greift ein Sicherheitsnetz: Wird die Prüfung auf GitHub rot, nimmt sie die Änderung sofort selbst zurück.

Murat hat diesen Ablauf am 21.12.2026 so beauftragt („direkt veröffentlichen, aber doppelt kontrolliert“).

## Grenzen (immer)

- **Nur Lerninhalt in `index.html` ändern.** Dazu gehören Beispielsätze und ihre Übersetzungen, Wortpaare, Lektions- und Übungstexte und die Liste „VON HAND GEPRÜFT“ (siehe unten).
- **Nie ändern:**
  - Programmlogik und Prüfregeln
  - `tests/`, `.github/`, `sw.js`, `manifest.webmanifest`, `README.md` und diese Datei
- **Höchstens 20 Korrekturen je Lauf.** Gezählt werden die Textstellen, die geändert werden müssten. Viele Funde, die auf dieselbe Stelle zurückgehen (zum Beispiel ein Campus-Baustein in Hunderten Campus-Texten), zählen als eine Korrektur. Wären es mehr als 20 Stellen, nichts ändern. Das deutet auf ein Grundproblem hin, etwa eine kaputte Regel. In der Meldung um eine Prüfung durch einen Menschen bitten.
- **Technische Fehler nicht korrigieren.** Gemeint sind Fehler, die nicht den Lerninhalt betreffen: Bedienung, Ton, Browser, Zeitüberschreitung. Stattdessen:
  - Sieht es nach einem einmaligen Aussetzer aus, die fehlgeschlagenen Jobs einmal neu starten: `POST /repos/muri61m/vokabeltrainer/actions/runs/{id}/rerun-failed-jobs`.
  - Sonst in der Meldung beschreiben, was kaputt ist.
- **Sprache des Inhalts:**
  - Englisch in britischer Schreibweise.
  - Deutsch nach neuer Rechtschreibung.
  - Die Übersetzung muss denselben Sinn haben.
  - Das Zielwort der Karte muss im Beispielsatz bleiben, damit Lückensätze weiter funktionieren.
  - So wenig wie möglich ändern.
- **Keine Gewalt-Befehle:**
  - kein `git push --force`
  - kein Löschen von Dateien, Zweigen oder Meldungen
  - keine persönlichen Daten in Commits oder Meldungen
- **Bei Zweifeln nicht veröffentlichen.** Lieber in der Meldung nachfragen.

## Ablauf

### 0. Gibt es etwas zu tun?

```bash
export NODE_PATH=$(npm root -g)
git fetch origin main && git checkout main && git reset --hard origin/main   # nur in dieser Automatik-Kopie
gh api "repos/muri61m/vokabeltrainer/issues?labels=pruefung&state=open" --jq '.[] | {number, title}'
```

- Läuft die tägliche Prüfung noch, bis zu 30 Minuten warten und dann erst nach Meldungen sehen. GitHub startet geplante Läufe manchmal verspätet.
  ```bash
  gh api "repos/muri61m/vokabeltrainer/actions/runs?branch=main&per_page=5" --jq '.workflow_runs[] | select(.name=="Prüfung") | {id, event, status, conclusion, created_at}'
  ```
- Keine offene Meldung mit der Kennzeichnung `pruefung`: fertig. Nichts ändern und kurz „nichts zu tun“ berichten.
- Meldung und Kommentare lesen:
  ```bash
  gh api repos/muri61m/vokabeltrainer/issues/NR
  gh api repos/muri61m/vokabeltrainer/issues/NR/comments
  ```
- GitHub erlaubt hier nur die REST-Schnittstelle (`gh api …`), kein GraphQL.

### 1. Alle Funde vollständig holen

```bash
node tests/inhalt.mjs            # Liste aller Funde (Rückgabe 1 = Funde)
node tests/inhalt.mjs --json     # dieselben Daten als JSON
```

Ist die Liste leer, die Meldung aber offen, war der Fehler technisch (siehe Grenzen).

### 2. Korrigieren

Jeden Fund einzeln prüfen und entscheiden, ob es ein echter Fehler ist oder ein Fehlalarm.

**Echter Fehler:**
- Den Text in `index.html` genau an dieser Stelle ersetzen. Dazu den alten Text suchen; er muss genau einmal vorkommen.
- Englischen Satz und deutsche Übersetzung gemeinsam ansehen.
- Kommt der alte Text mehrmals vor, so viel Nachbartext mitnehmen, bis die Stelle eindeutig ist.

**Wo der Text steht (Quelle im Fund):**
- „Lesebibliothek Campus-Text N“: Diese Texte setzt die App aus Bausteinen zusammen (Zeilen in `roles`, `issues`, `needs` und `frames`, je „Englisch|Deutsch“). Den ganzen Text gibt es in `index.html` nicht. Den fehlerhaften Baustein einmal korrigieren.
- „Grammatik-Lektion …“: Der Text steht als HTML in einer Zeichenkette. Nur den Wortlaut ändern, Auszeichnungen und Zeichen wie `’` oder `„“` stehen lassen.
- „Gesprächssimulator …“ und „E-Mail-Baustein …“: Die Texte stehen in den Listen `SCEN` und `MAILS`.

**Fehlalarm:**
- Gemeint ist: Der Satz ist nachweislich richtig, die Regel irrt.
- Dann den Satz unverändert lassen und in die Liste „VON HAND GEPRÜFT“ in `index.html` eintragen:
  - `texts`: genauer Satz
  - `words`: richtiges Wort, das dem Wortbestand fehlt, z. B. „Plätzen“
- Je Eintrag eine Zeile mit Begründung als Kommentar:
  ```js
  "Der genaue Satz.", // Fehlalarm Verbform: „Wir“ gehört zum vorigen Satz (geprüft am TT.MM.JJJJ)
  ```

Für jeden Fund festhalten: Quelle, alter Text, neuer Text bzw. Eintrag, Begründung.

### 3. Kontrolle 1: automatische Prüfungen

Alle drei müssen bestehen:

```bash
node tests/inhalt.mjs                      # muss „keine Funde“ melden (Rückgabe 0)
node tests/pruefung.mjs chromium pc        # muss „0 FEHL“ melden
node tests/pruefung.mjs chromium samsung   # muss „0 FEHL“ melden
git diff --stat                            # nur index.html darf geändert sein
```

### 4. Kontrolle 2: unabhängiger Zweitprüfer

- Einen eigenen Prüfer mit dem Agent-Werkzeug starten (Typ `general-purpose`, ohne Vorwissen).
- Ihm geben:
  - die Liste aller Änderungen (Quelle, alter Text, neuer Text, englischer Satz und deutsche Übersetzung, Begründung)
  - die Ausgabe von `git diff`
- Er prüft jede Änderung einzeln und antwortet je Änderung mit **OK** oder **NICHT OK** samt Grund. Seine Fragen:
  - Ist der neue Text richtig: Grammatik, Rechtschreibung, Englisch britisch?
  - Haben Satz und Übersetzung denselben Sinn?
  - Steht das Zielwort der Karte noch im Satz?
  - Ist ein Fehlalarm-Eintrag wirklich ein Fehlalarm?
  - Wurde nichts anderes verändert?
- Nur wenn **alle** Änderungen OK sind, geht es weiter.
- Bei NICHT OK nachbessern und Kontrolle 1 und 2 wiederholen, höchstens zweimal.
- Danach immer noch NICHT OK: nichts veröffentlichen. Lokale Änderungen verwerfen und in der Meldung berichten.

### 5. Veröffentlichen

```bash
git add index.html
git commit -m "Automatische Korrektur: N Inhaltsfehler (Meldung #NR)" -m "<Liste: Quelle – alt → neu>"
git push origin main
```

### 6. Sicherheitsnetz: GitHub-Prüfung abwarten

Den Lauf „Prüfung“ für den neuen Commit abwarten: jede Minute nachsehen, höchstens 40 Minuten.

```bash
gh api "repos/muri61m/vokabeltrainer/actions/runs?head_sha=SHA" --jq '.workflow_runs[] | select(.name=="Prüfung") | {id, status, conclusion}'
```

- **Grün:**
  - Die Prüfung schließt die Meldung selbst.
  - Dort einen Kommentar anhängen: was geändert wurde (alt → neu), Ergebnis von Kontrolle 1 und 2, Link zum Lauf.
- **Rot:**
  - Die eigene Änderung sofort zurücknehmen: `git revert --no-edit SHA && git push origin main`.
  - In der Meldung beschreiben, was passiert ist. Die Meldung bleibt offen.
- **Keine Antwort nach 40 Minuten:** In der Meldung vermerken, dass das Ergebnis offen ist. Nicht zurücknehmen.

Kommentar schreiben:

```bash
gh api -X POST repos/muri61m/vokabeltrainer/issues/NR/comments -F body=@kommentar.md
```

## Bericht

Am Ende jedes Laufs kurz auf Deutsch zusammenfassen:
- nichts zu tun, oder
- welche Funde es gab, was geändert wurde, wie beide Kontrollen und die GitHub-Prüfung ausgingen, oder
- warum nicht veröffentlicht wurde.

## Was nicht automatisch mitkommt

Die neutrale Fassung ohne Namen (`VokabelTrainer_Online_ohne_Namen.zip`) liegt nicht in diesem Repository. Automatische Korrekturen gelten nur für die Online-Fassung hier.
