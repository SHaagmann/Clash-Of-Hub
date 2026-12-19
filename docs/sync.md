# Eigene Spieldaten in ClashHub

## Ohne Schlüssel

Unter **Accounts → Account hinzufügen** legst du ein Dorf manuell an. Optional füllt ClashHub die Level der vorherigen Hallenstufen aus. Im Tracker kannst du jede Stufe korrigieren.

Wenn das Spiel in den erweiterten Einstellungen einen Dorfexport anbietet, kopiere dessen JSON. Wähle **Accounts → Importieren**, füge den Inhalt ein, prüfe die Vorschau und bestätige. Gebäude, Mauern, Truppen, Helden und weitere bekannte Objekte werden über die Spiel-IDs erkannt. Bei gleichem Tag aktualisiert ClashHub das vorhandene Dorf. Unbekannte Objekte werden übersprungen. Laufende Timer erfasst du im Planer. Bei identischen Gebäuden liefert der Export keine feste Nummerierung. Prüfe deshalb die Zuordnung zu deinen Plänen.

**Backup speichern** sichert sämtliche Accounts, Verläufe und Baupläne in einer JSON-Datei. Ein Backup enthält persönliche Daten. Bewahre es privat auf. Eine Wiederherstellung ersetzt nach Bestätigung alle lokalen Accounts. Die Auto-Synchronisierung bleibt anschließend deaktiviert, bis du sie wieder einschaltest.

## Spielerprofil lokal abrufen

Die [offizielle API](https://developer.clashofclans.com/) liefert unter anderem Rathaus, Trophäen, Clan, Spenden, Erfolge und Einheiten. Sie enthält keine Gebäudeliste und keine Bautimer. ClashHub behält die manuellen Angaben bei. Für diesen Weg brauchst du Node.js 22 oder neuer und einen API-Schlüssel für die öffentliche ausgehende IP-Adresse des Rechners. Bei einem IP-Wechsel musst du den Schlüssel im Entwicklerportal aktualisieren.

Lege außerhalb des Repositorys eine nur für dich lesbare Datei `clashhub.env` an. Ersetze den Platzhalter durch den API-Schlüssel ohne das Wort Bearer.

```dotenv
COC_API_TOKEN=DEIN_SCHLUESSEL
```

Starte im Projektordner diesen Befehl mit deinem Tag und den Pfaden deiner Wahl. Die Umleitung überschreibt eine vorhandene Zieldatei.

```sh
node --env-file=../clashhub.env scripts/sync-player.mjs '#2PPYQ8G' > ../player.json
```

Importiere die erzeugte Datei über **Accounts → Importieren**. Für aktuelle Werte wiederholst du Abruf und Import. Veröffentliche weder die Datei noch den Schlüssel im Repository. Verwende nie eine Umgebungsvariable mit dem Präfix `VITE_` für deinen Schlüssel.

## Optionaler API-Proxy

Für automatische Aktualisierungen muss ein eigener Rechner mit passender IP erreichbar sein. GitHub Pages hostet ausschließlich die statische App. Für den lokalen Betrieb mit dem Vite-Standardport ergänzt du in der privaten Datei folgende Zeilen. Tags mit Raute müssen in Anführungszeichen stehen.

```dotenv
COC_ALLOWED_ORIGIN=http://localhost:5173
COC_ALLOWED_TAGS="#2PPYQ8G,#9YQPG2"
COC_PROXY_PORT=8787
```

```sh
node --env-file=../clashhub.env scripts/proxy.mjs
```

1. Öffne die lokale Website im Browser unter der angegebenen Herkunft. Für Vite ist das üblicherweise `http://localhost:5173`.
2. Speichere unter **Einstellungen** die Basis-URL `http://127.0.0.1:8787`. Der Browser kann den lokalen Netzwerkzugriff separat abfragen.
3. Lege unter **Accounts → Account hinzufügen → Per Spielertag** einen Account an oder trage den Tag für ein vorhandenes Dorf ein.
4. Über **Einstellungen** kannst du den aktiven Account sofort oder automatisch alle 30 Minuten bei geöffneter App aktualisieren.

Der Proxy bindet nur an die lokale IPv4-Adresse. Für GitHub Pages setze `COC_ALLOWED_ORIGIN=https://shaagmann.github.io` ohne Pfad und ohne abschließenden Schrägstrich. Stelle dem Proxy bei einem entfernten Server einen HTTPS-Reverse-Proxy mit Zugriffsbeschränkung voran, beispielsweise über ein privates Netzwerk. Speichere die zugehörige HTTPS-Basis-URL in der App.

Akzeptiert werden nur Anfragen an `GET /players/%23TAG` für explizit freigegebene Tags. Bei erfolgreichen Abrufen antwortet der Proxy bis zu zwei Minuten aus dem Speicher. CORS schränkt Browser ein, prüft aber keine Identität. Andere Clients können den Origin-Header frei setzen. Andere Seiten unter derselben GitHub-Pages-Herkunft teilen sich diese Browserfreigabe. Halte den Proxy daher privat. Für weitere Accounts oder eine geänderte Herkunft passe die Datei an und starte den Proxy neu.
