# Dörfer und API-Schlüssel im Browser

**Wenn auf Windows sowohl der Profilabruf als auch der Schlüsseltest keine lesbare Antwort liefern**, kannst du [ClashHub für Windows x64](https://shaagmann.github.io/Clash-Of-Hub/ClashHub-Windows-x64.zip) verwenden. Entpacke das Archiv und starte **ClashHub.exe**. Die App öffnet sich im Browser. Sie liest über das lokale Programm auch HTTP-Fehler, die der Browser auf GitHub Pages nicht anzeigen kann. Für vorhandene Dörfer beachte die [Anleitung zur Datenübernahme](../desktop/README.md).

## Ein Dorf direkt verbinden

Du brauchst **nur deinen Spielertag** (z. B. `#2PPYQ8G` unter dem Spielernamen im Spiel) **und einen Entwickler-Schlüssel**. Den kurzen Dorf-Token aus dem Spiel gibst du in ClashHub nirgends ein.

1. Melde dich auf [developer.clashofclans.com](https://developer.clashofclans.com/) an. Erstelle unter **My Account → Create New Key** einen Entwickler-API-Schlüssel für die öffentliche IP-Adresse des Netzwerks, in dem du ClashHub nutzt. Der kurze Spieler-Verifizierungscode aus dem Spiel und der Login-Code der Supercell ID sind dafür ungeeignet.
2. Öffne [Account hinzufügen](https://shaagmann.github.io/Clash-Of-Hub/#accounts?new=1) und wähle **Per API**. Trage deinen Spielertag mit Raute und den Schlüssel ein. Das Eingabefeld akzeptiert auch das Präfix `Bearer`.
3. Mit **Dorf laden & speichern** ruft dein Browser das Profil direkt bei Supercell ab. Erst nach erfolgreichem Abruf werden Dorf und Schlüssel zusammen gespeichert. Mit **Nur speichern, später abrufen** kannst du das Dorf offline anlegen oder einen Schlüssel zunächst ohne Prüfung speichern. Dabei bleibt die Automatik aus.
4. Wiederhole die Schritte für weitere Spielertags. Einen bereits erfassten Account verbindest du über **API-Schlüssel hinzufügen** an seiner Karte. Du kannst einen eigenen Schlüssel je Dorf eintragen oder denselben gültigen Entwickler-Schlüssel mehrfach verwenden. Die Zuordnung erfolgt immer je Account und Spielertag.

## Welche IP muss ich freigeben?

Wähle beim Hinzufügen eines Dorfs oder unter [Einstellungen → Synchronisierung](https://shaagmann.github.io/Clash-Of-Hub/#settings) die Schaltfläche **IP-Adresse anzeigen**. Kopiere die öffentliche IPv4-Adresse und trage sie beim Erstellen des Schlüssels unter **Allowed IP Addresses** ein. Bei einem Netzwerkwechsel, einem VPN oder einer neuen IP-Zuweisung kann sich die Adresse ändern. Prüfe sie auf dem Gerät und in dem Netzwerk, in dem du ClashHub nutzt.

Nur auf Knopfdruck sendet der Browser eine separate Anfrage an [ipify](https://www.ipify.org/). Der Dienst sieht dabei die öffentliche IP des Anschlusses. Die Anfrage enthält weder Spielertag noch API-Schlüssel. ClashHub zeigt das Ergebnis vorübergehend an und speichert es weder im Dorfprofil noch in Backups. Bei geteilter VPN-Verbindung oder mehreren Internetanschlüssen kann Supercell eine andere Ausgangsadresse sehen.

Wenn du einen Schlüssel eingegeben oder für das ausgewählte Dorf gespeichert hast, vergleicht ClashHub die angezeigte IP lokal mit den darin enthaltenen IPv4-Freigaben. Der Vergleich berücksichtigt auch Adressbereiche. Ist die Freigabe nicht lesbar, kannst du die IP im Entwicklerportal selbst vergleichen. Eine passende Adresse allein bestätigt weder die Echtheit des Schlüssels noch seine Gültigkeit.

## Warum reicht der Token aus dem Spiel nicht?

Der im Spiel erzeugte API-Token dient zur Bestätigung des Dorfbesitzes über `POST /players/{playerTag}/verifytoken`. ClashHub braucht diese Bestätigung für die Anzeige des Profils nicht. Den Aufruf `GET /players/{playerTag}` autorisiert Supercell mit einem Entwickler-Schlüssel aus dem [Entwicklerportal](https://developer.clashofclans.com/). Den gleichen Schlüssel kannst du für alle deine Dörfer verwenden, solange deine öffentliche IP freigegeben ist.

## Synchronisieren

- **Synchronisieren** oben aktualisiert das ausgewählte Dorf. Auf den einzelnen Karten kannst du auch andere Dörfer direkt aktualisieren. Ab zwei verknüpften Dörfern erscheint **Alle synchronisieren**.
- Die Automatik ist beim direkten Hinzufügen vorausgewählt und lässt sich pro Dorf deaktivieren. Solange die App geöffnet ist, prüft sie etwa alle 30 Minuten, ob ein Abruf fällig ist. Ein erneuter Versuch erfolgt auch beim Öffnen, bei Rückkehr zum Tab und nach einer Offline-Phase, wenn der Abruf fällig ist. Der Browser kann Hintergrund-Tabs pausieren.
- Die API liefert unter anderem Rathaus, Bauarbeiterhalle, Trophäen, Clan, Spenden, Erfolge und Einheiten. Nicht übermittelte Gebäude, Mauern und Timer ergänzt du manuell oder per Dorfexport. Bestätigte Level entfernen die entsprechenden Aufträge aus der Warteschlange.
- Unter **Schlüssel verwalten** lässt sich ein Schlüssel ersetzen oder entfernen. Nach einem fehlgeschlagenen Test bleibt der vorherige Schlüssel erhalten. Beim Ändern des Spielertags oder Löschen eines Accounts entfernt ClashHub die bisherige Zuordnung. Einen Schlüssel kannst du außerdem im Entwicklerportal widerrufen.

## Datenschutz und Sicherungen

GitHub Pages liefert nur die statische App aus. In dieser Version sendet der Browser den Spielertag im Pfad und den zugeordneten Schlüssel als Authorization-Header über HTTPS an `api.clashofclans.com`. Die lokale Windows-Version verwendet dafür **ClashHub.exe** auf deinem PC. Nur die mitgelieferte Oberfläche darf die lokale Schnittstelle im Browser aufrufen. Das Programm speichert keine Schlüssel oder Dörfer auf der Festplatte. Beide Varianten verwenden feste Ziele und folgen keinen Weiterleitungen. Die Schlüssel gehören weder ins Repository noch in URL-Parameter.

ClashHub speichert Dorfprofile, Planungen und Verlauf im lokalen Browserprofil. Die API-Schlüssel liegen getrennt in IndexedDB. Jeder Eintrag wird mit Web Crypto und AES-GCM verschlüsselt, an Account und Spielertag gebunden und mit einem nicht exportierbaren Schlüssel desselben Browsers entschlüsselt. Damit bleibt der Klartext aus den gespeicherten Tabellen heraus. Die automatische Entschlüsselung ist kein Passwortschutz. Wer dein Browserprofil verwenden kann oder Skriptzugriff auf dieselbe Web-Herkunft hat, kann die Schlüssel verwenden. Auf GitHub Pages teilen sich Projekte unter `https://shaagmann.github.io` diese Herkunft. Nutze ein vertrauenswürdiges Gerät und ein eigenes Browserprofil.

**Backup speichern** exportiert Dörfer, Verläufe und Baupläne ohne API-Schlüssel. Bewahre die Datei privat auf. Eine vollständige Wiederherstellung ersetzt nach Bestätigung alle lokalen Accounts und entfernt vorhandene Schlüssel. Hinterlege sie anschließend neu. Auch das Löschen der Websitedaten oder ein Wechsel zu einem anderen Browserprofil erfordert eine neue Eingabe.

## Wenn der Abruf scheitert

1. Überprüfe, dass du den vollständigen Schlüssel aus **My Account** im Entwicklerportal für **Clash of Clans** kopiert hast. Kurze Codes aus dem Spiel erkennt ClashHub bereits vor dem Abruf.
2. Klicke im Formular auf **IP-Adresse anzeigen**. Bei einer Abweichung wechsle ins freigegebene Netz oder erstelle mit der angezeigten IP einen neuen Schlüssel.
3. Lautet die Meldung **„Supercell ist erreichbar“**, war ein separater Verbindungstest (`OPTIONS` am selben Profilendpunkt ohne API-Schlüssel) erfolgreich. Der Browser hat die Profilantwort verborgen. Das kann etwa passieren, wenn Supercell den Zugriff verweigert und die Antwort keine CORS-Freigabe enthält. Prüfe, ob der Schlüssel noch im Portal vorhanden ist, und kopiere ihn vollständig neu. Ist auch der Verbindungstest fehlgeschlagen, prüfe Internetzugang, VPN und Inhaltsblocker.
4. Wähle im Formular **Schlüssel bei Supercell testen**. Der Browser ruft auf Knopfdruck die Länderliste direkt bei Supercell ab (`GET /v1/locations?limit=1`). Er sendet den eingegebenen Schlüssel ohne Spielertag. Eine lesbare Länderliste bestätigt den Zugriff auf diesen Endpunkt. Prüfe dann, ob du den Spielertag aus deinem Profil statt des Clantags eingegeben hast. Bleibt auch die Testantwort verborgen, lässt sich die Ursache im Browser nicht eindeutig bestimmen.
5. Unter der Fehlermeldung kannst du **Dorf aus dem Spiel importieren** wählen. Dabei muss der Tag des Exports zum eingegebenen Dorf passen. Der neue, ungeprüfte Schlüssel wird verworfen. Ein fehlgeschlagener Abruf verändert weder bisherige Dorfdaten noch einen bereits gespeicherten Schlüssel. Gib Schlüssel und Dorf-Token nie in Support-Nachrichten weiter.

## Dorf direkt aus dem Spiel übernehmen

1. Öffne in Clash of Clans **Einstellungen → Weitere Einstellungen → Datenexport** und kopiere die Dorfdaten im JSON-Format. Die Bezeichnung kann je nach Spielversion abweichen.
2. Öffne den [Dorfimport](https://shaagmann.github.io/Clash-Of-Hub/#accounts?import=1). Mit **Aus Zwischenablage einfügen** liest ClashHub auf Knopfdruck den kopierten Export. Wenn der Browser das blockiert, füge ihn ins Textfeld ein und wähle **Import prüfen**.
3. Kontrolliere Spielertag und Rathaus in der Vorschau. Du kannst einen Anzeigenamen vergeben und erkannte laufende Upgrades übernehmen. Bei bestehenden Dörfern ist die Timerübernahme zunächst ausgeschaltet. Erst **Jetzt importieren** speichert die Änderungen.

Der Import verarbeitet die Daten lokal und benötigt keinen API-Schlüssel. Gebäude, Mauern, Truppen, Helden und weitere bekannte Objekte werden über die Spiel-IDs erkannt. Bei gleichem Tag aktualisiert ClashHub das vorhandene Dorf. Unbekannte Objekte werden übersprungen. Der Export enthält keine aktuellen Trophäen, Clan- oder Spendenwerte. Er ist eine Momentaufnahme. Für neue Daten wiederholst du den Import. Eine schon eingerichtete API-Synchronisierung bleibt bestehen.

Für laufende Upgrades verwendet ClashHub den Exportzeitpunkt und die Restsekunden. Bei aktivierter Übernahme ersetzen erkannte Timer die Planung für diese Objekte. Ohne Zeitstempel, bei Gruppeneinträgen, Ausrüstungsumbauten oder Superladungen wird kein Timer angesetzt. Prüfe bei Beschleunigungen die Endzeiten und bei identischen Gebäuden die Zuordnung im Planer.

## Manuell und per JSON

Du kannst ein Dorf ohne Schlüssel unter **Account hinzufügen → Manuell** führen. Für Backups, Dorfexporte und Spielerprofile öffnest du **Accounts → Importieren**.

Ein einzelnes Profil im offiziellen API-Format kannst du ebenfalls als JSON importieren. Ein solcher Profilimport erhält bereits zugeordnete Schlüssel. Die Browser-App benötigt keine zusätzlichen Skripte und keinen Server.
