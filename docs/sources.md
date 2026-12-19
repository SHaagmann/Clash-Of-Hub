# Spieldaten und Rechenregeln

[ClashHub v1](../public/gamedata/v1.json) umfasst 237 Einträge und 3.416 Levelzeilen für Rathaus 1–19 und Bauarbeiterhalle 1–10. Das Spiel nennt die Bauarbeiterhalle auch Meisterhütte. Das Frontend lädt diese Daten von der eigenen Website. Die Generierung benötigt keine Spielerprofile oder API-Schlüssel.

## Herkunft und Stand

| Quelle | Verwendung | Lizenz der Quelle |
| --- | --- | --- |
| [ClashKing Assets, 24. November 2026](https://github.com/ClashKingInc/ClashKingAssets/tree/996a639ec887560bead815f76bc3942d1c931930/assets/static_data) | Grundwerte, Abhängigkeiten, Supercell-IDs, Freischaltungen und [deutsche Namen](https://github.com/ClashKingInc/ClashKingAssets/blob/996a639ec887560bead815f76bc3942d1c931930/assets/translations/DE.json) | [GNU GPL v3](../public/gamedata/ClashKing-LICENSE.txt) |
| [Christopher Pezza, clash-of-clans-data](https://github.com/chiefpansancolt/clash-of-clans-data/tree/7afaa0375e5865c04021836a3a4192ffcfea092d/data/builder/army-buildings) | Preise und Bauzeiten einzelner Armee- und Verstärkungslager der Bauarbeiterbasis | [MIT](../public/gamedata/Camps-LICENSE.txt) |
| [Goblins Farm, Spielversion 19.32.5](https://github.com/GoblinsFarm/clash-of-clans-data/tree/25ebfb777bf7aab497fc23873bc3fc2298f4cc39/data) | Kosten der Blizzardaxt aus `equipment.json`, Forschungszeit für Barbaren-Level 2 aus `troops.json` und Gegenprüfung der Grundwerte | [CC BY 4.0](../public/gamedata/GoblinsFarm-LICENSE.txt) |

Die offiziellen [Update-Hinweise zum Rathaus 19](https://supercell.com/en/games/clashofclans/de/blog/release-notes/das-clash-der-titanen-update-geht-live/) beschreiben die neuen Mauern, Verschmelzungen, Squads und Bauwerke. Die [Ankündigung der legendären Ausrüstung](https://supercell.com/en/games/clashofclans/blog/news/an-all-new-equipment-rarity-is-coming-to-clash-of-clans-2/) und die [Beschreibung des Fertigungsereignisses vom Dezember](https://supercell.com/en/games/clashofclans/de/blog/news/heiz-die-schmiede-an-es-wird-zeit-fuer-das-fertigungsereignis-2/) ergänzen den Datenstand. Die Blizzardaxt kostet insgesamt 79.760 glänzende, 5.100 leuchtende und 705 Sternenerze. Bei den Kosten für Wächter-Level 2–5 weichen Supercells Ankündigung und beide aus dem Spiel ausgelesenen Datenquellen voneinander ab. Der Katalog verwendet die übereinstimmenden Werte der Spieldateien.

Die [Bildquellen](art.md) sind separat aufgeführt. Clash of Clans und die Spielgrafiken gehören Supercell Oy. ClashHub ist ein inoffizielles Fanprojekt im Rahmen der [Fan Content Policy](https://supercell.com/en/fan-content-policy/).

## Aktualisierung und Prüfung

Das Skript verwendet Python ab 3.9 und ausschließlich die Standardbibliothek. Die Quelladressen enthalten feste Commit-IDs. Ein normaler Build verwendet die eingecheckte JSON-Datei ohne externe Abfragen.

```sh
python3 scripts/update-gamedata.py
git diff -- public/gamedata
npm test
npm run build
```

Für ein neues Spielupdate zuerst die Commit-IDs im [Generator](../scripts/update-gamedata.py) anpassen. Danach die Änderungen mit den offiziellen Update-Hinweisen vergleichen. Vor der Ausgabe prüft das Skript die Mengen, Preise, Reihenfolge, Freischaltbedingungen und einige Referenzwerte. Änderungen an den Testwerten erfordern eine Prüfung gegen die Quellen. Neu hinzugekommene Objekte brauchen auch [passende Bilddateien](art.md). Quellen, Lizenzen und die [Kurzfassung für die Website](../public/gamedata/SOURCES.txt) mitpflegen.

## Zuordnung der Daten

- `sourceId` entspricht der numerischen Supercell-ID. Die Blizzardaxt wird über ihren englischen Namen erkannt. Der Grundkatalog enthält für sie noch keine ID.
- `counts[n]` gibt die Anzahl eines Objekts auf Rathaus- oder Bauarbeiterhallenlevel n an. Der Platz an Index 0 bleibt frei. Für das Hauptdorf und die Bauarbeiterbasis gibt es getrennte Einträge.
- `levels[n - 1]` beschreibt den Weg auf Level n. Bei Gebäuden verzeichnet ClashKing den Preis der Zielstufe, bei Einheiten und Ausrüstung den des nächsten Upgrades. Der Generator verschiebt nur bei der zweiten Gruppe Preis und Zeit um eine Position. Zum Beispiel erfordert die Bogenschützen-Königin von Level 85 auf 86 laut Katalog 215.000 Dunkles Elixier und sechs Tage ohne Vergünstigungen.
- `th` ist die früheste mögliche Hallenstufe. Der Generator berücksichtigt dabei die direkten Anforderungen und den Ausbau der Produktionsgebäude. `requires` benennt benötigte Level etwa für Kaserne, Labor, Heldenhalle, Begleiterhaus und Schmied.
- `startLevel` gibt die Stufe beim Freischalten an. Manche Truppen der Bauarbeiterbasis und der Kampfschrauber überspringen mehrere Stufen. Die vorherigen Zeilen haben keine zusätzlichen Kosten oder Zeiten.
- `seconds` sind Sekunden vor Rabatten. `cost` enthält die benötigten Ressourcen in ganzen Einheiten. Die beiden Dörfer haben getrennte Bestände. Der Wert für eine Mauer wird als Gold ausgewiesen, auch wenn alternativ Elixier möglich ist.
- `instances` enthält die unterschiedlichen Baupreise der einzelnen Armee- und Verstärkungslager der Bauarbeiterbasis. Der erste Eintrag gehört zum ersten Lager.
- Für Mauern auf Rathaus 19 gibt es 350 Plätze. Der Zusatz `count` am Ziellevel 20 begrenzt dieses Level auf 150 Segmente.
- Die drei Wächter zählen als Verteidigungsgebäude, Squads und Belagerungsmaschinen zum Labor. Jede Heldenausrüstung setzt den zugehörigen Helden voraus. Für die Blizzardaxt nennt die Datenquelle ab Level 31 eine Schmiedestufe 11, der Katalog reicht nur bis 10. Wir verwenden dafür Rathaus 18 gemäß Supercell und die höchste vorhandene Schmiedestufe.

## Verschmelzungen

Die Mengen entsprechen dem Zielzustand nach vollständiger Verschmelzung. Der Generator zieht verbrauchte Ausgangsgebäude pro Halle ab. `merge` enthält pro Zielobjekt die benötigten Ausgangsgebäude einschließlich der Aufrüstungsbedingung `geared`. Bei einem Wechsel auf Rathaus 17 ist die Adlerartillerie auf Level 7 als direkte Voraussetzung eingetragen.

| Ab Rathaus | Im Zielzustand verbrauchte Gebäude in dieser Stufe |
| --- | --- |
| 16 | Vier Bogenschützentürme und vier Kanonen |
| 17 | Drei weitere Bogenschützentürme und drei weitere Kanonen, davon je eine aufgerüstete Variante, sowie die Adlerartillerie |
| 18 | Vier Magiertürme |
| 19 | Zwei Bogenschützentürme und zwei Streukatapulte |

Bei einem teilweise verschmolzenen Dorf können ausstehende Vorarbeiten an verbrauchten Gebäuden fehlen. Die Kosten der Verschmelzung selbst sind im jeweiligen Zielgebäude enthalten. Für die tatsächliche Durchführung sind die im Spiel angezeigten Voraussetzungen maßgeblich.

## Grenzen

Die Berechnungen setzen reguläre Preise und Zeiten voraus. Temporäre Aktionen, Superladungen, Ausrüstungsbeschaffung, Juwelenkäufe, B.O.B.-Aufgaben und zeitlich begrenzte Einheiten liegen außerhalb des Katalogs. Supertruppen folgen den Stufen ihrer Basistruppen. Bei Ausrüstung deckt der Katalog die aufgelisteten Objekte unabhängig davon ab, ob sie gerade erhältlich sind. Ein Eintrag für Level 1 ohne Preis bildet die Freischaltung ab. Bei Änderungen am Spiel kann eine manuelle Aktualisierung der Momentaufnahme erforderlich sein.
