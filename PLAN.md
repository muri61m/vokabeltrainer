# Plan: schneller und einfacher Englisch lernen

Ziel: Ein Anfänger (A1) kann am Uni-Schalter Fragen verstehen und antworten, mit etwa 15 bis 20 Minuten am Tag.
Beauftragt von Murat am 22.12.2026. Jede Etappe wird einzeln gebaut, doppelt geprüft und veröffentlicht.

## Ausgangslage (gemessen am 22.12.2026)

- Auf „Üben“ waren 49 Knöpfe zu sehen, im Menü 28 weitere.
- Wiederholungen standen an vier Orten: Tagesplan, Schalter-Schnellkurs, Uni-Start, Lernpfad.
- Neue Wörter kamen in allgemeiner Reihenfolge („Mitbewohner“, „Spitzname“), nicht passend zum Beruf.
- Grammatik wurde nicht an den Sätzen erklärt, die man am Schalter braucht.
- Technische Fehler wurden nur gemeldet, nicht behoben.

## Etappen

| Nr. | Etappe | Woran man den Erfolg erkennt | Stand |
|---|---|---|---|
| 1 | Einfache Ansicht „☀️ Heute“: ein Knopf führt durch den Tag | höchstens 16 Knöpfe, höchstens 5 Schritte | fertig |
| 2 | Wörter für den Schalter zuerst (60 Wörter, A1/A2) | „card“ unter den ersten 20 neuen Wörtern | fertig |
| 3 | Technische Fehler automatisch korrigieren, mit engen Grenzen | KORREKTUR.md, Schritt T | fertig |
| 4 | Grammatik an den eigenen Schalter-Sätzen: 8 Muster wie „Could you …?“, „… is missing“, „I’ll …“, je 3 Minuten | jedes Muster mit kurzer Regel in einfachen Worten, Beispielen und Übung; eigener Schritt in „Heute“ | fertig |
| 5 | Wiederholungen aus Uni-Start und Lernpfad in „Heute“ sammeln | ein Schritt für Schalter, Uni-Start und Lernpfad | fertig |
| 6 | Sprechen prüfen: Die App hört zu und zeigt, welche Wörter ankamen | freiwillig, funktioniert auch ohne Mikrofon | fertig |
| 7 | Wochen-Check: 10 Fragen vom Schalter, Ergebnis im Vergleich zur Vorwoche | sichtbarer Fortschritt, schwache Sätze kommen öfter | fertig |
| 8 | Lernmethoden aus der Forschung: neue Sätze zweimal mit Abstand abrufen, Abendrunde und Morgen-Start, Wenn-dann-Pläne, wechselnde Stimmen, Blitzrunde, Rückblick nach dem Dienst | jede Methode als eigener Prüfpunkt, Tag bleibt bei etwa 15 bis 20 Minuten | fertig |
| 9 | Fokus auf Lernen (beauftragt am 23.12.2026): beim Öffnen eine Aufgabe und ein Knopf, beim Lernen eine Sache je Bildschirm, der Uni-Stoff als ein Weg mit 5 Schritten, drei Bereiche unten | höchstens 4 Knöpfe auf der Startseite, beim Lernen kein Menü, klares Ende „Für heute geschafft“ | fertig |
| 10 | Zurück zur gewohnten Ansicht (beauftragt am 23.12.2026): Die App startet immer in der normalen Ansicht wie vor Etappe 1, die einfache gibt es nur über den Knopf „☀️ Einfache Ansicht“ | Startseite wie Version 14, dazu genau ein neuer Knopf; „← Normale Ansicht“ und Zurück-Taste führen zurück | fertig |
| 11 | Verstehen-Training (beauftragt am 23.12.2026): dieselbe Frage in acht statt zwei Formulierungen je Thema, Tempo steigt mit dem Können, Nachfragen als richtige Antwort, schwere Sätze, die danach einfacher gesagt werden | 96 Hörsätze, 10 schwere; ein Knopf im Schnellkurs, keiner auf der Startseite | fertig |
| 12 | English Club ausbauen (beauftragt am 24.12.2026): Buchstabenvergleich beim Schreiben, Medaillen, Croissant-Stunde, „⚑ Melden“, Sammelkarten, ein Beispielsatz je Karte. Nur eigene Texte und Bilder | `tests/club.mjs` grün, Sätze zu allen 5.104 Karten (A1 bis C2), LanguageTool ohne neue Hinweise | fertig (24.12.2026) |
| 13 | English Club mitprüfen (beauftragt am 24.12.2026): Die automatische Korrektur und das Lektorat zweimal täglich gelten auch für den English Club | `tests/club_inhalt.mjs` ohne Funde, LanguageTool ohne neue Hinweise, KORREKTUR.md mit Abschnitt „English Club“ | fertig (24.12.2026) |
| 14 | English Club: Lückensätze, Grammatikfehler wiederholen, Version und Neuigkeiten (beauftragt am 24.12.2026: „Alle drei einbauen“). Design und Lernstand bleiben | `tests/club.mjs`, `tests/club_inhalt.mjs` und `tests/auswahl.mjs` grün: alle 5.104 Sätze mit Lücke und vier Antworten, alte Lernstände unverändert, Meldung bei neuer Version | fertig (24.12.2026) |
| 15 | English Club: „Eigene Listen“ (beauftragt am 24.12.2026: Vokabellisten aus dem Schulbuch einbauen). Die Listen selbst bleiben auf dem Gerät und kommen nicht in dieses öffentliche Projekt | `tests/club.mjs` grün: Laden, alle Übungen, Antworten, Sicherung, Neuladen, lange Namen; Kapitel und Lernstand des English Club unverändert | fertig (24.12.2026) |
| 16 | English Club: fehlende Einstellungen ergänzen (beauftragt am 24.12.2026). Tempo und Uhr bei „Speed“, alle Testarten im Blitz, Umfang 5 bis alle, Testarten je Kapitel, Karteikarten blättern, Zuordnen mit Kacheln und Uhr, Sticker, Hintergrund, Rahmen, Filter, Wunschserie, Tagestüte, Grammatik nach Bereichen. Design und Lernstand bleiben. Nicht vorgesehen: alles, was Konten und einen Server braucht (Klassenansicht, Tauschen und Abstimmen mit anderen, Anmeldecode) | `tests/club.mjs`, `tests/club_inhalt.mjs`, `tests/auswahl.mjs` und `tests/pruefung.mjs` grün; alte Lernstände und Sicherungen unverändert lesbar | fertig (24.12.2026) |
| 17 | English Club: „Eigene Listen“ liest auch Dateien mit Kapitel-Überschriften in eckigen Klammern (beauftragt am 24.12.2026). Die Listen selbst bleiben weiter auf dem Gerät | `tests/club.mjs` grün mit einer erfundenen Probeliste | fertig (24.12.2026) |
| 18 | „Eigene Listen“ auch im VokabelTrainer (beauftragt am 24.12.2026: „für die anderen design hinzufügen“), normale und einfache Ansicht. Beide Designs teilen sich die Listen, die Lernstände bleiben getrennt. Design bleibt. Dazu 20 Beispielsätze, die zur falschen Wortbedeutung gehörten, ersetzt; der Selbsttest erkennt diese Fehlerart jetzt | `tests/listen.mjs` grün: Laden, 13 Übungen in jedem Kapitel, Antworten, Abgleich beider Designs, Sicherung, Entfernen; alle bisherigen Prüfungen grün | fertig (24.12.2026) |
| 19 | English Club: Aufbau nach Murats Vorlage (beauftragt am 24.12.2026). Kopf mit Welle, drei Reiter, Kapitelseite, Grammatikseite, Profil und Buchauswahl neu geordnet; dazu ein Paket mit elf Seiten je Unit, Lautpaare, Lernstand, Duelle auf dem Gerät, Gastrunde, Urkunden, Schulhof und Töne. Alles mit eigenem Code, eigenen Texten und Zeichen. Nicht dabei, weil dafür ein Server nötig wäre: Konto, Kurs mit anderen Geräten, Zugang für Lehrkräfte. Der VokabelTrainer bleibt unverändert | `tests/club_aufbau.mjs`, `tests/club.mjs`, `tests/club_inhalt.mjs` und `tests/listen.mjs` grün, alte Lernstände bleiben erhalten | fertig (24.12.2026) |
| 20 | English Club: Boutique, Schatztruhen, großes Album und Modenschau (beauftragt am 24.12.2026: „Alle vier einbauen“). 30 Alben mit 360 Karten, deren Wörter alle zum Wortschatz gehören, Album-Quiz, Beutel mit Schlüsseln und Boostern, 22 Stücke Mode, 14 Mottos. Eigene Zeichnungen, Texte und Zeichen; bezahlt wird nur mit gesammelten Croissants. Nicht dabei: Wetten, und alles, wofür ein Server nötig wäre. Der VokabelTrainer bleibt unverändert | `tests/club_aufbau.mjs` prüft Kaufen, Anprobe, Schlüssel, Truhen mit ihren Wahrscheinlichkeiten, Alben, Quiz, Modenschau und Sicherung; alte Lernstände bleiben erhalten | fertig (24.12.2026) |
| 21 | English Club: Ton wie im VokabelTrainer (beauftragt am 24.12.2026). Klänge bei jedem Tippen, automatisches Vorlesen, Stimme und Tempo wählbar, zweiter Versuch bei stummer Stimme. VokabelTrainer: eigene Listen über einen Link laden, immer mit Rückfrage | `tests/club_aufbau.mjs` prüft Klänge, Vorlesen und Stimmenwahl und dass die Lösung nie vorab zu hören ist; `tests/listen.mjs` prüft gute und kaputte Links und dass nichts an einen Server geht | fertig (24.12.2026) |
| 22 | English Club in der Prüfung mit echten Browsern (beauftragt am 24.12.2026: „English Club aufnehmen“): Safari auf Mac und iPhone, Edge, Chrome auf Android. Mit echten Klicks und Tastatur, gemessenen Tönen, zu Ende gesprochenen Ansagen, eigener Liste aus einem Link und Start beider Apps ohne Internet. Am Aussehen und an den Apps ändert sich nichts | Gegenprobe mit zehn eingebauten Fehlern: `tests/echt.mjs` findet alle zehn; die unveränderte App bleibt grün. Dabei gefunden und behoben (Version 35): Eine kaputte Stimme wurde bei jedem Wort neu versucht | fertig (25.12.2026): Safari, Edge und Android grün. Im iPhone-Simulator bleiben Vorlesen, Ton beim Tippen und Start ohne Internet ungeprüft |
| 23 | Drittes Design „HUD“ (beauftragt am 24.12.2026: wie die Anzeige im Film Iron Man): Cyan und Orange auf Dunkelblau, Glasflächen mit schrägen Ecken, drehende Ringe, Startanimation, bewegte Szene im Hintergrund, Startseite als Cockpit. Eigene Zeichnungen; die beiden anderen Designs bleiben unverändert | `tests/auswahl.mjs` grün: Auswahl mit drei Fenstern, HUD offline, gemeinsamer Lernstand, alle Ansichten ohne Fehler und ohne Überbreite | fertig (24.12.2026) |
| 24 | HUD in der Prüfung mit echten Browsern (beauftragt am 25.12.2026: „HUD mitprüfen“): Weg über die Auswahl, Startbild, Schriften, Ecken, bewegte Szene, Reaktor mit dem Lernstand des English Club, Lagebericht, Karten, Eintippen, alle Ansichten und Übungen, Start ohne Internet. Auswahl und HUD laufen auch in Firefox und mit der Safari-Technik. Dabei gefunden und behoben (Version 37): Auf dem Android-Prüfgerät war die Szene unsichtbar, weil dessen Grafik keine Zeichenflächen anzeigt; dort malt jetzt der Prozessor. English Club und HUD hatten kein Symbol im Browser-Tab. Außerdem blieb der iPhone-Teil auf überlasteten Prüf-Macs hängen: Verlorene Nachrichten werden jetzt wiederholt, ein stummer Simulator wird neu gestartet und ein stehen gebliebener Mac nachgeholt | Gegenprobe mit elf eingebauten Fehlern im HUD: `tests/echt.mjs` findet alle elf, dazu die alte Szene auf dem Android-Gerät; das unveränderte HUD bleibt grün. Gegenprobe für die Steuerung: 32 absichtlich verlorene Nachrichten ändern das Ergebnis nicht. Ob die Szene zu sehen ist, misst ein Bildschirmfoto. Offen: Der Prüf-Mac zeigt gar keine Seiteninhalte an, das Aussehen in Safari prüft nur der iPhone-Simulator | in Arbeit |

### Quellen zu Etappe 8

- Abrufen und verteilt üben: Dunlosky u. a. 2013, https://www.kent.edu/kent/news/success/all-study-strategies-not-created-equal-according-kent-state-researchers
- Lernen, schlafen, wiederlernen: Mazza u. a. 2016, https://www.bps.org.uk/research-digest/faster-learning-and-longer-retention-interleave-study-sessions-sleep
- Wenn-dann-Pläne: Gollwitzer und Sheeran 2006, https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions
- Mehrere Stimmen (kleiner, uneinheitlicher Vorteil): https://experts.umn.edu/en/publications/the-role-of-talker-variability-in-nonnative-phonetic-learning-a-s/
- Blitzrunde und Rückblick sind eigene Ideen für den Schalter, ohne Studie dazu. Die Studien betreffen nicht genau diese Lerngruppe: Wenn-dann-Pläne sind für das Erreichen von Zielen belegt, nicht für Vokabeln; die Studien zu mehreren Stimmen betreffen das Lernen von Lauten, nicht ganze Sätze.

## Regeln für jede Etappe

- Kein Lernstand geht verloren.
- Die App startet in der normalen Ansicht. Die einfache Ansicht bleibt ein Knopf und wird nicht wieder zur Startseite, außer Murat wünscht es. Aussehen und Aufbau der normalen Ansicht bleiben gleich.
- Texte in einfachem Deutsch, britisches Englisch.
- Eigene Prüfpunkte, alle Tests grün, unabhängige Zweitprüfung, Live-Abgleich.
