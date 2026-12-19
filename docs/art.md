# Spielgrafiken in ClashHub

ClashHub ist ein inoffizieller, kostenloser Fan-Guide. Supercell hat dieses Angebot weder erstellt noch genehmigt. Die Spielgrafiken und Marken gehören Supercell Oy. Für ihre Verwendung gilt die [Fan Content Policy von Supercell](https://supercell.com/en/fan-content-policy/).

## Quellen

| Grafik | Quelle | Aufbereitung für die Website |
| --- | --- | --- |
| Einheiten, Gebäude, Gegenstände, Ressourcen, Symbole und Rathaus 17–19 | [ClashKing Assets](https://github.com/ClashKingInc/ClashKingAssets/tree/996a639ec887560bead815f76bc3942d1c931930/assets) | Originaldateien mit lokalen Namen. Die Porträts der beiden Helden der Bauarbeiterbasis liegen zusätzlich als kleine Vorschaubilder vor. |
| Rathaus 1–16 und Bauarbeiterhalle 1–10 der Bauarbeiterbasis | [Anubhav1603, Clash of Clans Assets](https://github.com/Anubhav1603/clash-of-clans-assets/tree/6e229ba1ea3cbd8d3374e6a29f7b6ea5d0c5a502/Townhalls) | Für die Webauslieferung als WebP mit einer maximalen Kantenlänge von 768 Pixeln gespeichert. |
| Blizzard Axe | [NotAmti, Clash of Clans Datamine](https://github.com/NotAmti/Clash-of-Clans-Datamine/tree/6b25e4fac059139a27093cc471bd8bc3de34492f/reports/assets/2026-11-16_0f8af5ebc59d) | Einzelbild aus dem animierten Ausrüstungssymbol. |

Danke an das ClashKing-Team für den offenen Bildkatalog. Das Quellrepository verweist auf die [GNU GPL v3](../public/gamedata/ClashKing-LICENSE.txt). Die Rechte an Supercells Grafiken bleiben davon unberührt.

## Zuordnung und Aktualisierung

Das [Quellenverzeichnis](art-sources.json) enthält pro Quelle eine Basis-URL mit festem Commit und eine Zuordnung der lokalen Dateinamen zu den ursprünglichen Pfaden. Die Website lädt die Grafiken lokal aus `public/assets/`. Sie überträgt dabei keine Spielertags an die Bildquellen.

Für jeden [Eintrag im Spielkatalog](../public/gamedata/v1.json) entspricht der Dateiname der ID mit der Endung `.webp`. Die übrigen Gebäudebilder zeigen jeweils eine repräsentative Ausbaustufe. Das tatsächliche Level steht im Tracker. Die Rathausbilder `th-{level}.webp` und die Bilder der Bauarbeiterhalle `bh-{level}.webp` gibt es für jede Stufe einzeln.

Nach einem Datenupdate lassen sich fehlende Vorschaubilder im Repository mit Node.js finden.

```sh
node -e 'const fs=require("node:fs"); for (const {id} of require("./public/gamedata/v1.json")) if (!fs.existsSync("public/assets/"+id+".webp")) console.log(id)'
```

Die Landschaft und die vier Kennzahlsymbole wurden für ClashHub mit einem Bildgenerator erstellt. Das Wappen ist eine eigene SVG-Grafik.
