# Dörfer und API-Schlüssel im Browser

## Ein Dorf direkt verbinden

1. Melde dich auf [developer.clashofclans.com](https://developer.clashofclans.com/) an. Erstelle unter **My Account → Create New Key** einen Entwickler-API-Schlüssel für die öffentliche IP-Adresse des Netzwerks, in dem du ClashHub nutzt. Der kurze Spieler-Verifizierungscode aus dem Spiel und der Login-Code der Supercell ID sind dafür ungeeignet.
2. Öffne [Account hinzufügen](https://shaagmann.github.io/Clash-Of-Hub/#accounts?new=1) und wähle **Per API**. Trage deinen Spielertag mit Raute und den Schlüssel ein. Das Eingabefeld akzeptiert auch das Präfix `Bearer`.
3. Mit **Dorf laden & speichern** ruft dein Browser das Profil direkt bei Supercell ab. Erst nach erfolgreichem Abruf werden Dorf und Schlüssel zusammen gespeichert. Mit **Nur speichern, später abrufen** kannst du das Dorf offline anlegen oder einen Schlüssel zunächst ohne Prüfung speichern. Dabei bleibt die Automatik aus.
4. Wiederhole die Schritte für weitere Spielertags. Einen bereits erfassten Account verbindest du über **API-Schlüssel hinzufügen** an seiner Karte. Du kannst einen eigenen Schlüssel je Dorf eintragen oder denselben gültigen Entwickler-Schlüssel mehrfach verwenden. Die Zuordnung erfolgt immer je Account und Spielertag.

## Welche IP muss ich freigeben?

Wähle beim Hinzufügen eines Dorfs oder unter [Einstellungen → Synchronisierung](https://shaagmann.github.io/Clash-Of-Hub/#settings) die Schaltfläche **IP-Adresse anzeigen**. Kopiere die öffentliche IPv4-Adresse und trage sie beim Erstellen des Schlüssels unter **Allowed IP Addresses** ein. Bei einem Netzwerkwechsel, einem VPN oder einer neuen IP-Zuweisung kann sich die Adresse ändern. Prüfe sie auf dem Gerät und in dem Netzwerk, in dem du ClashHub nutzt.

Nur auf Knopfdruck sendet der Browser eine separate Anfrage an [ipify](https://www.ipify.org/). Der Dienst sieht dabei die öffentliche IP des Anschlusses. Die Anfrage enthält weder Spielertag noch API-Schlüssel. ClashHub zeigt das Ergebnis vorübergehend an und speichert es weder im Dorfprofil noch in Backups. Bei geteilter VPN-Verbindung oder mehreren Internetanschlüssen kann Supercell eine andere Ausgangsadresse sehen.

## Warum reicht der Token aus dem Spiel nicht?

Der im Spiel erzeugte API-Token dient zur Bestätigung des Dorfbesitzes über `POST /players/{playerTag}/verifytoken`. ClashHub braucht diese Bestätigung für die Anzeige des Profils nicht. Den Aufruf `GET /players/{playerTag}` autorisiert Supercell mit einem Entwickler-Schlüssel aus dem [Entwicklerportal](https://developer.clashofclans.com/). Den gleichen Schlüssel kannst du für alle deine Dörfer verwenden, solange deine öffentliche IP freigegeben ist.

## Synchronisieren

- **Synchronisieren** oben aktualisiert das ausgewählte Dorf. Auf den einzelnen Karten kannst du auch andere Dörfer direkt aktualisieren. Ab zwei verknüpften Dörfern erscheint **Alle synchronisieren**.
- Die Automatik ist beim direkten Hinzufügen vorausgewählt und lässt sich pro Dorf deaktivieren. Solange die App geöffnet ist, prüft sie etwa alle 30 Minuten, ob ein Abruf fällig ist. Ein erneuter Versuch erfolgt auch beim Öffnen, bei Rückkehr zum Tab und nach einer Offline-Phase, wenn der Abruf fällig ist. Der Browser kann Hintergrund-Tabs pausieren.
- Die API liefert unter anderem Rathaus, Bauarbeiterhalle, Trophäen, Clan, Spenden, Erfolge und Einheiten. Nicht übermittelte Gebäude, Mauern und Timer ergänzt du manuell oder per Dorfexport. Bestätigte Level entfernen die entsprechenden Aufträge aus der Warteschlange.
- Unter **Schlüssel verwalten** lässt sich ein Schlüssel ersetzen oder entfernen. Nach einem fehlgeschlagenen Test bleibt der vorherige Schlüssel erhalten. Beim Ändern des Spielertags oder Löschen eines Accounts entfernt ClashHub die bisherige Zuordnung. Einen Schlüssel kannst du außerdem im Entwicklerportal widerrufen.

## Datenschutz und Sicherungen

GitHub Pages liefert nur die statische App aus. Beim Abruf sendet der Browser den Spielertag im Pfad und den zugeordneten Schlüssel als Authorization-Header über HTTPS an `api.clashofclans.com`. Es gibt keinen zwischengeschalteten Dienst. Die App akzeptiert keine eigene Serveradresse und folgt keinen Weiterleitungen für diese Abfrage. Die Schlüssel gehören weder ins Repository noch in URL-Parameter.

ClashHub speichert Dorfprofile, Planungen und Verlauf im lokalen Browserprofil. Die API-Schlüssel liegen getrennt in IndexedDB. Jeder Eintrag wird mit Web Crypto und AES-GCM verschlüsselt, an Account und Spielertag gebunden und mit einem nicht exportierbaren Schlüssel desselben Browsers entschlüsselt. Damit bleibt der Klartext aus den gespeicherten Tabellen heraus. Die automatische Entschlüsselung ist kein Passwortschutz. Wer dein Browserprofil verwenden kann oder Skriptzugriff auf dieselbe Web-Herkunft hat, kann die Schlüssel verwenden. Auf GitHub Pages teilen sich Projekte unter `https://shaagmann.github.io` diese Herkunft. Nutze ein vertrauenswürdiges Gerät und ein eigenes Browserprofil.

**Backup speichern** exportiert Dörfer, Verläufe und Baupläne ohne API-Schlüssel. Bewahre die Datei privat auf. Eine vollständige Wiederherstellung ersetzt nach Bestätigung alle lokalen Accounts und entfernt vorhandene Schlüssel. Hinterlege sie anschließend neu. Auch das Löschen der Websitedaten oder ein Wechsel zu einem anderen Browserprofil erfordert eine neue Eingabe.

## Wenn der Abruf scheitert

Prüfe Spielertag, Schlüssel und IP-Freigabe. Ein Wechsel zwischen WLAN, Mobilfunk und VPN kann die öffentliche IP ändern. Einige API-Fehler enthalten keine CORS-Freigabe. In diesem Fall zeigt der Browser lediglich einen Netzwerkfehler an. ClashHub behält die bisherigen Dorfdaten bei. Bei zu vielen Anfragen oder Wartungsarbeiten kannst du es später erneut versuchen.

## Manuell und per JSON

Du kannst ein Dorf ohne Schlüssel unter **Account hinzufügen → Manuell** führen. Wenn das Spiel in den erweiterten Einstellungen einen Dorfexport anbietet, kopiere dessen JSON. Wähle **Accounts → Importieren**, füge den Inhalt ein, prüfe die Vorschau und bestätige. Gebäude, Mauern, Truppen, Helden und weitere bekannte Objekte werden über die Spiel-IDs erkannt. Bei gleichem Tag aktualisiert ClashHub das vorhandene Dorf. Unbekannte Objekte werden übersprungen. Laufende Timer erfasst du im Planer. Bei identischen Gebäuden liefert der Export keine feste Nummerierung. Prüfe deshalb die Zuordnung zu deinen Plänen.

Ein einzelnes Profil im offiziellen API-Format kannst du ebenfalls als JSON importieren. Ein solcher Profilimport erhält bereits zugeordnete Schlüssel. Die Browser-App benötigt keine zusätzlichen Skripte und keinen Server.
