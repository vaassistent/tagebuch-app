# Tagebuch

Installierbare Web-App, die ohne Internet rechnet und speichert. Dieses Repository enthält nur den Programmcode, keine persönlichen Daten.

- `calc.js` Rechenregeln
- `sync.js` lokaler Speicher (IndexedDB) und Abgleich mit einem privaten GitHub-Repository
- `app.js` Oberfläche
- `sw.js` legt die App auf dem Gerät ab. Nach jeder Änderung am Code die Versionsnummer `V` erhöhen, sonst bleibt die alte Fassung aktiv.

Der Zugangsschlüssel wird in der App eingegeben und nur auf dem Gerät gespeichert. Niemals hier ablegen.
