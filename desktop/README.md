# ClashHub für Windows

Die Windows-Version eignet sich, wenn dein Browser die Profilantwort von Supercell auf GitHub Pages nicht lesen kann. Die Oberfläche bleibt im Browser. Das lokale Programm fragt Supercell von deinem PC aus ab und zeigt bei einer Ablehnung den HTTP-Status.

## Erste Schritte

1. Lade [ClashHub für Windows x64](https://shaagmann.github.io/Clash-Of-Hub/ClashHub-Windows-x64.zip) herunter. Entpacke die ZIP-Datei und starte **ClashHub.exe**. Du benötigst keine Administratorrechte und keine zusätzliche Laufzeitumgebung. Die Datei ist nicht digital signiert. Beachte die Sicherheitshinweise von Windows.
2. Dein Standardbrowser öffnet **http://127.0.0.1:38765/#accounts**. Falls der Tab nicht automatisch erscheint, öffne diese Adresse bei laufendem Programm selbst.
3. Wenn du bereits Dörfer auf der Website hast, übernimm zuerst dein Backup. Die Anleitung steht unten.
4. Wähle **Account hinzufügen → Per API** oder **API-Schlüssel hinzufügen** bei einem vorhandenen Dorf. Trage deinen Spielertag und den langen Schlüssel von [developer.clashofclans.com](https://developer.clashofclans.com/) ein. Du kannst einen Schlüssel für mehrere Dörfer verwenden.
5. Über **IP-Adresse anzeigen** prüfst du die Freigabe auf diesem PC. Mit **Schlüssel bei Supercell testen** prüfst du den Zugriff auf die Länderliste. Wähle **Dorf laden & speichern** für den eigentlichen Profilabruf.
6. Lass für die automatische Synchronisierung das Programmfenster und den Tab geöffnet. Du kannst beide minimieren. Der Browser kann Hintergrund-Tabs pausieren. Zum Beenden schließe den Tab und das Programmfenster.

## Vorhandene Dörfer übernehmen

Wähle auf [GitHub Pages](https://shaagmann.github.io/Clash-Of-Hub/#accounts) **Backup speichern**. In der lokalen Version wählst du **Importieren → JSON-Datei auswählen**. Prüfe die Vorschau. **Alle Daten ersetzen** ersetzt die Dörfer der lokalen Version. Sichere sie bei Bedarf zuerst. Hinterlege anschließend die API-Schlüssel neu, da Backups keine Schlüssel enthalten.

Verwende bei jedem Start dasselbe Browserprofil. Die lokale Adresse und GitHub Pages haben getrennte Speicherbereiche. Bei einem Programmupdate kannst du die neue EXE bei geschlossenem Programm im selben Browserprofil mit den vorhandenen Daten verwenden.

## Fehlermeldungen

| Meldung | Was du prüfen kannst |
| --- | --- |
| HTTP 403, IP-Adresse abgelehnt | Die IP des Abrufs wurde von Supercell abgelehnt. Prüfe die Freigabe für dein aktuelles Netzwerk und gegebenenfalls VPN oder Proxy. |
| HTTP 401 oder 403, Anmeldung abgelehnt | Kopiere den vollständigen aktiven Schlüssel aus dem Clash-of-Clans-Entwicklerportal. Der kurze Dorf-Token genügt dafür nicht. |
| HTTP 404 | Überprüfe den Spielertag aus deinem Profil. |
| HTTP 429 oder 503 | Versuche es nach einer Pause erneut. |
| HTTP 502 oder 504 | Prüfe Internetverbindung, Proxy und Firewall. |
| Port belegt | Schließe eine bereits laufende Instanz von ClashHub. Wenn ein anderes Programm den Port verwendet, gib dort keine Schlüssel ein. |

Die lokale Version kann keine IP-Sperre oder abgelaufenen Schlüssel aufheben. Teile bei Rückfragen nur die Fehlermeldung. Halte den Schlüssel, die IP und dein Backup privat.

## Datenschutz und Überprüfung

ClashHub.exe bindet nur an die lokale IPv4-Adresse 127.0.0.1. Die eingebettete App verwendet die IndexedDB im Browserprofil. Das Programm verarbeitet den Schlüssel im Arbeitsspeicher und sendet ihn ausschließlich per HTTPS an die offizielle Clash-of-Clans-API. Es schreibt weder API-Schlüssel noch Dorfprofile in Dateien oder Protokolle. Nur die separate IP-Abfrage kontaktiert auf Klick ipify ohne Schlüssel oder Spielertag.

Die [SHA-256-Prüfsumme](https://shaagmann.github.io/Clash-Of-Hub/ClashHub-Windows-x64.zip.sha256) kannst du im Downloadordner mit dem Ergebnis dieses PowerShell-Befehls vergleichen.

```powershell
Get-FileHash .\ClashHub-Windows-x64.zip -Algorithm SHA256
```

Zum Selbstbauen im [Repository](https://github.com/SHaagmann/Clash-Of-Hub) brauchst du Node.js 24 mit npm und Go ab 1.24. Führe die folgenden Befehle im Projektverzeichnis auf Windows aus.

```powershell
npm ci
npm run build:desktop
Set-Location desktop
go test ./...
go build -trimpath -buildvcs=false -o ClashHub.exe .
```
