---
title: "Projektquellcode sichern und wiederherstellen"
description: "Erstelle und prüfe einen Sicherungsstand, stelle ihn in einem neuen Verzeichnis wieder her und kontrolliere die Sicherungskette und die verbleibende Kapazität."
---

`npm run backup` sichert das lokale Projekt. Prüfe die freien Plätze mit `npm run backup -- --status` und bewahre die gesamte Kette der Vorgänger auf. [Browserprofile](../../../README.md#readme-backup), Zugangsdaten, vertrauliche Nachweise und Produktivdaten benötigen eigene Sicherungen.

Führe die Sicherung vor dem Bearbeiten und vor der Übergabe aus. Notiere jeweils den Namen des Sicherungspunkts. Übertrage Lerndaten mit der [ZIP-Datei des Profils](../../../README.md#readme-backup), den [Exporten aus dem Schreibbereich](../../../docs/writing.md#storage-and-exchange) und separat gespeicherten Ressourcen oder der verschlüsselten Schlüsseldatei.

## Wiederherstellung {#restore}

Setze die Shellvariable `SNAPSHOT` auf den UTC-Verzeichnisnamen am Ende des ausgegebenen Sicherungspfads. Verwende nur diesen Namen. Setze `DESTINATION` auf den Pfad eines neuen Verzeichnisses in einem vorhandenen Ordner.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Wähle ein noch nicht vorhandenes Zielverzeichnis. Vor dem Anlegen prüft der Befehl die Quelldateien anhand der Hashwerte im Manifest. Er prüft auch die Kopien. Vergleiche die wiederhergestellten Dateien mit unabhängig gesicherten Hashwerten, bevor du Originale entfernst. Installiere die Abhängigkeiten neu, richte die Zugangsdaten separat ein und erstelle die Website erneut.

## Aufbewahrung der Sicherungen {#retention}

`npm run backup` bewahrt bis zu 30 vollständige Sicherungspunkte auf. Unveränderte Dateien werden erst nach Prüfung wiederverwendet. Fehlt eine geerbte Kopie oder ist sie beschädigt, übernimmt die neue Sicherung die Datei aus dem Arbeitsverzeichnis und lässt die alte Kopie unberührt. Bei voller Belegung prüft die Rotation zuerst die Dateien für den zweitältesten Sicherungspunkt. Nach dem Speichern wird dieser unter seinem bisherigen Namen zur vollständigen Basis. Nur der älteste wird entfernt. Plane Platz für eine vollständige Kopie ein. Lösche Vorgängerverzeichnisse nie von Hand.

Sicherung, Wiederherstellung und Zusammenführung verwenden dieselbe Sperre. Prüfe vor dem Entfernen einer verwaisten Sperre, wem sie gehört. Starte die Sicherung nach einer unterbrochenen Rotation erneut. Prüfe getrennte Ketten einzeln. Die automatische Rotation lässt unvollständige Sicherungen und anders benannte Ordner aus.

## Sicherungen zusammenführen {#consolidation}

Für `node scripts/backup.mjs --compact` ist eine ausdrückliche Zustimmung nötig. Wenn eine andere Kette einen dieser Sicherungspunkte benötigt, bricht der Befehl ab, ohne etwas zu ändern. Der Befehl prüft den neuesten vollständigen Sicherungspunkt, speichert eine eigenständige Kopie und löscht die bisherigen Sicherungspunkte dieser Kette unwiderruflich. Andere Ketten und unvollständige Verzeichnisse bleiben erhalten. Weitere Löschungen erfordern eine eigene Zustimmung. Sichere danach ausstehende Änderungen mit `npm run backup`.

[Tests zur Wiederherstellung](../../../tests/backup.test.mjs)
