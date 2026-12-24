---
title: "Projektquellcode sichern und wiederherstellen"
description: "Erstelle und prüfe einen Sicherungsstand, stelle ihn in einem neuen Verzeichnis wieder her und kontrolliere die Sicherungskette und die verbleibende Kapazität."
---

`npm run backup` liefert einen Wiederherstellungspunkt. Prüfen Sie die Kapazität mit `npm run backup -- --status`. Halten Sie die Elternkette intakt. [Browser-Profilien](../../../README.md#readme-backup), Geheime, private Hinweise und Produktionsdaten benötigen getrennte Wiederherstellungspläne.

Führen Sie den Befehl vor der Bearbeitung und erneut vor der Übergabe aus. Notieren Sie den ermittelten Snapshot-Namen. Ein unverändertes Arbeitsverzeichnis kann denselben Namen zweimal zurückliefern. Erstellen Sie die Seite aus der wiederhergestellten Quelle nach dem Neustellen der Abhängigkeiten. Um die Lerndaten eines Benutzers zu verschieben, verwenden Sie [das Profil-ZIP](../../../README.md#readme-backup), [die Schreibexporte](../../../docs/writing.md#storage-and-exchange) sowie alle getrennt gespeicherten Ressourcen oder das verschlüsselte Schlüsseldatei.

## Wiederherstellung {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Prüfen Sie die wiederhergestellten Dateien anhand unabhängiger Hash-Werte, bevor eine Quelle abgeschaltet wird. Installieren Sie die Abhängigkeiten und konfigurieren Sie die Zugangsdaten separat.

## Aufbewahrung der Sicherungen {#retention}

`npm run backup` speichert die neuesten 30 vollständigen Snapshots. Ein unverändertes Projekt nutzt den neuesten Snapshot. Bei Kapazitätverlust wird ein geänderter Backup verwendet, um die erforderlichen Dateien zur Umwandlung des zweiten Snapshots in eine vollständige Basis zu überprüfen. Nachdem der neue Snapshot gespeichert wurde, veröffentlicht er diese Baseline unter ihrem ursprünglichen Namen und entfernt nur den ältesten Snapshot. Lassen Sie Platz für eine vollständige Baseline. Löschen Sie einen Elternordner niemals manuell.

Backup, Wiederherstellung und Zusammenführung teilen einen Lock. Überprüfen Sie die Besitzrechte, bevor ein veralteter Lock entfernt wird. Führen Sie den Backup-Prozess nach einem unterbrochenen Rotationsvorgang erneut aus. Verloren gegangene Historien erfordern eine Prüfung. Unvollständige Snapshots und Backup-Verzeichnisse mit separatem Namen liegen außerhalb der automatischen Rotation.

## Sicherungen zusammenführen {#consolidation}

Erhalten Sie vor `node scripts/backup.mjs --compact` explizite Genehmigung. Dadurch werden alle älteren Recovery Points dauerhaft deaktiviert. Ein separater Purge erfordert eine separate Genehmigung. Führen Sie nachfolgend mit `npm run backup` die offenen Änderungen ab.

[Erholungstests](../../../tests/backup.test.mjs)
