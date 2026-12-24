# Strassenlage – Unfälle auf Schweizer Strassen

## Leitfrage
Wie hat sich die Unfallstatistik seit 1992 in der Schweiz verändert?

## Kurzbeschreibung
Strassenlage ist eine Scroll-Geschichte über Unfälle mit Personenschaden auf Schweizer Strassen von 1992 bis 2025. Ein Auto fährt von der Nebenstrasse über Haupt- und Autostrasse bis auf die Autobahn. Auf jeder Strassenart zeigen Diagramme, wie sich die Unfallzahlen entwickelt haben, wie schwer die Unfälle waren und ob im Sommer oder im Winter mehr passiert. Ein Filter am Ende lässt Besucher:innen eigene Kombinationen aus Jahr, Saison, Strassenart, Unfalltyp und Schwere abfragen.

## Links
- **Website:** https://intermed3.usadahor.myhostpoint.ch/projekt/
- **Datenquelle:** Bundesamt für Statistik (BFS), [Tabelle px-x-1106010100_102](https://www.bfs.admin.ch/asset/de/px-x-1106010100_102)

## Learnings
Wir haben gelernt, wie man eine Datenbank aufbaut und mit Daten füllt, und wie man diese Daten danach wieder abruft, um sie auf einer Website verständlich und ansprechend darzustellen.

## Schwierigkeiten
- **Grosse Datenmenge:** Der BFS-Datensatz hat über 340'000 Zellen. Wir mussten entscheiden, welche Dimensionen wir zusammenfassen (Monate → Saison, Wochentage aufsummiert), damit die Datenbank übersichtlich bleibt.
- **Reihenfolge im JSON-stat:** Die Werte stehen in einem einzigen Array. Stimmt die Reihenfolge der Schleifen nicht mit der Reihenfolge der Dimensionen überein, entstehen still falsche Zahlen. Darum prüft `extract.php` den Aufbau der Datei.
- **Doppelte Zeilen beim erneuten Import:** `ON DUPLICATE KEY UPDATE` funktioniert erst mit einem Unique Key über alle beschreibenden Spalten.
- **Bezeichnungen zwischen PHP und JavaScript:** Das Frontend erkennt Strassenarten und Unfalltypen an den BFS-Bezeichnungen. Schon kleine Abweichungen führen zu leeren Diagrammen.

## Benutzte Ressourcen
- Bundesamt für Statistik: [px-x-1106010100_102](https://www.bfs.admin.ch/asset/de/px-x-1106010100_102)
- [Chart.js](https://www.chartjs.org/) für das Liniendiagramm
- [PHP-Handbuch: PDO](https://www.php.net/manual/de/book.pdo.php)
- [JSON-stat-Format](https://json-stat.org/)
- Google Fonts: DM Sans, DM Serif Display
- Unterlagen und Code-Alongs des Moduls IM3 (FHGR)

## Screenshots

| Desktop | Mobile |
|---|---|
| ![Desktop-Ansicht](docs/screenshot-desktop.png) | ![Mobile-Ansicht](docs/screenshot-mobile.png) |

## Marktstand

![Gruppenfoto am Marktstand](docs/Markstand_4.jpg)

| Leitfrage und Datenquelle | Mockup Version 1 | Mockup Version 2 |
|---|---|---|
| ![Leitfrage und Datenquelle](docs/Markstand_3.jpeg) | ![Mockup Version 1](docs/Markstand_2.jpeg) | ![Mockup Version 2](docs/Markstand_1.jpeg) |