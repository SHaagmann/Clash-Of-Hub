# ClashHub

[**ClashHub auf GitHub Pages öffnen**](https://shaagmann.github.io/Clash-Of-Hub/)

[**Windows-Version herunterladen (x64)**](https://shaagmann.github.io/Clash-Of-Hub/ClashHub-Windows-x64.zip) · [Einrichtung und Datenübernahme](desktop/README.md)

Falls der Browser die Antworten von Supercell nicht lesen kann, öffnet **ClashHub.exe** die App lokal und ruft die API direkt vom Windows-PC ab. Dörfer und Schlüssel bleiben im Browserprofil. Die lokale App und GitHub Pages verwenden getrennte Speicherbereiche.

Deutschsprachiger Fortschritts- und Upgrade-Planer für Clash of Clans. Du kannst direkt mit dem Demo-Account „ShadowKing“ starten. Die Website ist öffentlich. Deine Accounts, Level, Pläne und Statistiken bleiben in der IndexedDB dieses Browserprofils. Eine Registrierung ist nicht erforderlich.

## Einstieg

1. Öffne [Accounts](https://shaagmann.github.io/Clash-Of-Hub/#accounts) und wähle **Account hinzufügen → Per API**. Gib den Spielertag und API-Schlüssel ein und klicke auf **Dorf laden & speichern**. Du kannst auch ein Dorf manuell anlegen oder einen Dorfexport bzw. ein Spielerprofil als JSON importieren. Mit „Vorherige Hallenstufen als maximiert übernehmen“ erhältst du einen korrigierbaren Startwert.
2. Prüfe im Fortschritt die einzelnen Gebäude, Mauern und Einheiten. Du kannst auch mehrere gleiche Gebäude gleichzeitig setzen. In den Detailfenstern stellst du die Priorität der nächsten Upgrades ein. Ein Wechsel zwischen Heimatdorf und Bauarbeiterbasis ist über die Dorfauswahl möglich.
3. Wähle im [Upgrade-Planer](https://shaagmann.github.io/Clash-Of-Hub/#planner) deine Strategie, die Anzahl der Bauarbeiter und den Rabatt. Über das Uhrsymbol trägst du laufende Upgrades mit ihrer Restzeit ein. „Automatisch planen“ erstellt einen Vorschlag für die nächsten freien Plätze. Du kannst die Warteschlange bearbeiten und geplante Upgrades vorziehen.
4. Übernimm nach dem tatsächlichen Abschluss das neue Level. Ein bereits per Profilabgleich oder manueller Eingabe bestätigtes Level entfernt den zugehörigen Auftrag ebenfalls. Die Statistiken zeigen Änderungen und Vergleiche zwischen Accounts.
5. Speichere unter **Accounts → Backup speichern** regelmäßig eine lokale Sicherung. Wenn du die Browserdaten löschst oder das Gerät wechselst, kannst du die Daten aus dieser Datei wiederherstellen.

## Berechnungen

- Der Fortschritt basiert auf der Summe erreichter Level im Verhältnis zu allen möglichen Leveln der gewählten Hallenstufe. Jedes Mauerstück zählt einzeln. Offene Upgrades sind die verbleibenden Level. Unbekannte Einträge zählen als Level 0. Das kann vor der Erfassung deiner Gebäude einen hohen Rückstand ergeben.
- Beim Rushing vergleicht ClashHub mit den maximalen Stufen des vorigen Rathauses. Du kannst im Tracker auch das höchste verfügbare Rathaus als Ziel wählen.
- Strategien gewichten Kategorien und wichtige Freischaltungen. Persönliche Prioritäten haben Vorrang. Markiere dabei häufig genutzte Truppen selbst. Die App hat keinen Zugriff auf deine Angriffshistorie.
- Die Timeline berücksichtigt erfasste Voraussetzungen, laufende Timer, getrennte Warteschlangen, Bücher, Hämmer und den Gold Pass. Die Gesamtrestzeit ist eine Schätzung bei kontinuierlicher Auslastung und ausreichend Ressourcen. Die tatsächliche Reihenfolge und Wartezeiten können das Ergebnis ändern.
- Die [Spieldaten](docs/sources.md) sind eine versionierte Momentaufnahme mit 237 Objekten und 3.416 Leveln für beide Dörfer. Bei teilweisen Gebäudeverschmelzungen, zeitlich begrenzten Angeboten und fehlender Ausrüstung kann es Abweichungen geben.

## API und lokale Nutzung

Du kannst denselben Entwickler-Schlüssel für mehrere Dörfer verwenden oder je Dorf einen eigenen hinterlegen. Ein Klick aktualisiert einzelne oder alle verbundenen Dörfer. Die optionale Automatik synchronisiert bei geöffneter App alle 30 Minuten. Spielertag und Schlüssel gehen beim Abruf direkt an Supercell.

Mit **IP-Adresse anzeigen** ermittelst du beim Hinzufügen eines Dorfs oder in den [Einstellungen](https://shaagmann.github.io/Clash-Of-Hub/#settings) die öffentliche IPv4 für die Freigabe im Entwicklerportal. Erst auf Klick fragt der Browser dafür ipify ab. Die Anfrage enthält weder Spielertag noch API-Schlüssel.

Die Schlüssel liegen verschlüsselt in einem getrennten IndexedDB-Speicher. Wer Zugriff auf dasselbe Browserprofil oder dieselbe Web-Herkunft hat, kann sie verwenden. Backups enthalten keine API-Schlüssel. Nach einer vollständigen Wiederherstellung musst du die Schlüssel erneut eintragen. Siehe [Einrichtung und Datenschutz](docs/sync.md).

Für Gebäude, Mauern und Timer öffne den [Dorfimport ohne Schlüssel](https://shaagmann.github.io/Clash-Of-Hub/#accounts?import=1). Kopiere im Spiel unter **Einstellungen → Weitere Einstellungen → Datenexport** das JSON, füge es ein und bestätige die Vorschau. Bei aktiven Boosts können die übernommenen Endzeiten abweichen. Wiederhole den Import für neue Daten.

Kann der Browser die Profilantwort nicht lesen, lässt sich der Schlüssel im Formular separat an der Supercell-Länderliste testen. Der Dorfimport funktioniert unabhängig von dieser Verbindung.

Die PWA speichert nach dem ersten vollständigen Laden auch die Spieldaten und Grafiken offline. Browsermitteilungen zu Timern benötigen die Freigabe und eine aktive App. Unter **Einstellungen → Stream Deck** kannst du Direktlinks für die Aktion „Webseite“ kopieren. Der Standardbrowser verwendet sein lokales Profil.

## Entwicklung

Für die Web-App wird Node.js 24 mit npm verwendet. Der Katalog liegt bereits im Repository.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Der Stack besteht aus React, TypeScript, Vite, Tailwind CSS, Lucide, Recharts, Dexie und vite-plugin-pwa. Der Produktionsbuild landet in `dist/`. Hash-Routen und relative Assets unterstützen den Projektpfad von GitHub Pages. Der [Workflow](.github/workflows/deploy.yml) prüft Pull Requests und veröffentlicht nach erfolgreichen Tests und Build auf `main`.

Für eine Aktualisierung der Spieldaten zuerst die [Quellen und Besonderheiten](docs/sources.md) prüfen, die Quellversionen im Generator anpassen und anschließend `python3 scripts/update-gamedata.py` ausführen. Die Versionsbindung macht den vorhandenen Katalog reproduzierbar.

## Hinweise

Die Daten basieren auf ClashKing Assets, Goblins Farm und Christopher Pezza. Siehe [Datenquellen](docs/sources.md), [Bildnachweise](docs/art.md) und [Lizenzangaben](public/gamedata/SOURCES.txt).

This material is unofficial and is not endorsed by Supercell. For more information see Supercell’s [Fan Content Policy](https://supercell.com/en/fan-content-policy/).
