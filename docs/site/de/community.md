---
title: "Community-Kurse als ZIP für die Offline-Nutzung erstellen"
description: "Prüfe Herkunft, Lizenzen und Urheber, erstelle ein importierbares Kurspaket und kontrolliere die Lese- und Hörmaterialien für jedes Thema."
---

## ZIP-Datei installieren {#installing-a-zip}

Wählen Sie in [Bibliothek](https://lingfern.com/library) **Ressourcenimport → ZIP-Import**. Wählen Sie bis zu 100 Archive gleichzeitig aus. Lingfern überprüft zunächst die Anzahl der Dateien und das 100 MiB pro-Datei-Limit. Danach wird jede Datei nacheinander überprüft und installiert. Wenn eine spätere Datei fehlschlägt oder Sie die Aktion abbrechen, bleiben die abgeschlossenen Installationen verfügbar. Prüfen Sie die Installationsanzahl und versuchen Sie nur die fehlenden Pakete erneut.

| Was du hast | Wo wird es eingesetzt? |
| --- | --- |
| Ein Thema oder eine Community-Lektion als ZIP-Datei | Importiere die ursprüngliche Datei in das Profil, das die Lektionen verwenden wird. Halte die ZIP-Datei für die Wiederherstellung bereit. |
| Ein ZIP-Datei aus dem aktuellen öffentlichen Download-Katalog | Importiere es ohne Neupacken. Der Browser prüft das Archiv gegenüber dem Katalog und überprüft die einzelnen Dateien. Installierte öffentliche Ressourcen werden in diesem Browser von Profilen geteilt. |
| Eine Ressource mit dem Hinweis **Direkter Download nur, keine ZIP-Datei** | Wählen Sie es unter **Offline-Inhalte** aus und wählen Sie **Herunterladen**. Dazu gehören AJ-BERT, beide Stanza-Pakete und Hol-CCG. |
| Ein Profil, ein Schreiben oder ein Begleitarchiv | Wiederherstellen Sie es in [Backup](../../../README.md#readme-backup), [Schreiben](../../../docs/writing.md#storage-and-exchange) oder [dem Begleiteditor](../../../docs/growth.md), je nach dem. |

## ZIP für eine Community-Lektion erstellen {#building-a-community-lesson-zip}

Nutzen Sie das [getestete Paketbeispiel](../../../tests/communityPack.test.ts) und das [Kurs-Schema](../../../src/shared/content.ts). Legen Sie die Dateien im Wurzelverzeichnis der Archive ab. Verwenden Sie UTF-8 JSON, normale gespeicherte oder definierte Einträge, und kein umschließendes Verzeichnis. Der [Validator](../../../src/data/communityPack.ts) akzeptiert bis zu 2,000 Einträgen und 300 MiB erweitert.

| Datei | Erforderliche Inhalte |
| --- | --- |
| `manifest.json` | `format` ist `lingfern-community-content`, `version` ist `1` und `language` ist `en`. Stelle ein `id` mit 1–64 kleinschreibung, Ziffern und Bindestrichen bereit, das mit einem Buchstaben oder Ziffer beginnt. Liste das Lernziel `levels` und die Gesamtanzahl `materialCount` über die Lektionen. In `files`, kartiere jeden andere Pfad auf seine entkomprimierte `bytes` und kleinschreibungsbasierte hexadezimale `sha256`. |
| `sources.json` | Liste Quellen mit eindeutigen IDs von 1 bis 100. Jeder benötigt `id`, `title`, `author`, `license` und `attribution`. HTTPS für ein optionales `sourceUrl`. |
| `lessons.json` | Liste bis zu 50 Lessons mit eindeutigen IDs und insgesamt bis zu 100 Materialien. Jedes Lesson benötigt einen gültigen `sourceId` und jedes Material einen `rootId`. Nur ein Paket, das ein validiertes Lesekorpus oder ein gesprochenes Korpus enthält, kann eine leere Liste von Lessons liefern. |
| Optionale Einträge | `dictionary.json` kann bis zu 1,000 Einträgen mit einem Begriff, Definition, Beispiel und Quell-ID enthalten. Verweisen Sie auf jedes Medienfile im Inhalt und überprüfen Sie dessen Hash. Verwenden Sie Pfade wie `media/clip-1.mp3` oder `media/map.png`. |

Der Importer prüft Verweise und Medien und markiert importierte Lektionen als Entwürfe. Ein erfolgreicher Import stellt lediglich die Datei-Kompatibilität sicher. Die Quellrechte und die Unterrichtsgeeignetheit werden separat überprüft. Die speziellen Korpusformate und ihre erforderlichen Hinweise werden unten beschrieben.

## Lese- und Hörmaterial nach Thema herunterladen {#reading-and-listening-topic-downloads}

Die erforderliche Spur nach dem [Corpus-Guide](../../../content/corpus/README.md) behalten. Bevor ein geändertes Referenzpaket neu erstellt wird, fügen Sie alle zuvor verwendeten Versionen hinzu, die von unterstützten Clients benötigt werden, zur [Halteliste](../../../content/retained-resource-packs.json). Neubau und Prüfung anhand der überprüften Eingaben mit `npm run corpus:rebuild-packs`. Dadurch werden veraltete Archive entfernt.

Verwende eine neue versionierte URL, sobald die ZIP-Bytes ändern. Folge dem [Release Runbook](../../../docs/release-runbook.md), um die genauen Ressourcen mit ihrem Katalog zu stagen.

### Eingabedateien des Pakets reproduzieren {#reproducing-package-inputs}

Nutzen Sie den [Teaching-Context-Packer](../../../scripts/teaching-source-packs.mjs) mit `private/corpus/teaching-contexts/inputs.json`. Für [Themenausdehnung](../../../scripts/topic-expansion-packs.mjs) speichern Sie die ursprünglichen Erkennungen, das erhaltene Audio, die Credits, die Ausrichtung und die [Überprüfungsnachweise](../../../docs/history/README.md) getrennt von den Projektabschnitten. Prüfen Sie die Eingaben mit `--check` vor der Wiederherstellung.

Für eine Batch-Eingabe setze den überprüften Export-Verzeichnis und die beibehaltene Shard-Anzahl ein. Prüfe die resultierenden Bytes anhand der verfügbaren Paketbelege.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Aufbau eines Themenpakets {#topic-package-structure}

[Lesen von Aufzeichnungen](../../../src/core/corpus.ts) · [Hören von Aufzeichnungen](../../../src/core/spokenCorpus.ts) · [ZIP-Validierung](../../../src/data/zip.ts) · [Paketvalidierung](../../../src/data/communityPack.ts) · [Katalog](../../../src/shared/resourceCatalogue.ts)

Sorgen Sie dafür, dass einzelne Zitierungen getrennt bleiben und die Identitäten der zugrundeliegenden Arbeiten bei den Aufnahmen erhalten bleiben. Urheberrechte, Audioqualität und die Unterstützung einer Frage sind unabhängige Entscheidungen. Halten Sie Prüfberichte und bestehende Materialien innerhalb ihres ursprünglichen Umfangs auf. Bewahren Sie die ursprünglichen ZIP-Dateien für die Wiederherstellung nach der Wiederherstellung eines Lernprofils.

## Nachschlagewerke {#reference-resources}

Der [öffentliche Ressourcenserver](../../../src/data/resourcePack.ts) akzeptiert die aktuelle `lingfern-public-resources`-Archive für eine aufgeführte Gruppe und Version. Die Grenzen betragen 20 MiB komprimiert und 40 MiB dekomprimiert. Prüfe im [Laufzeitkatalog](../../../public/resources/catalogue.json) die herunterladbaren ZIP-Dateien unter `downloads.packs`, die einzelnen Dateilisten unter `offline.groups` und die Themenpakete unter `sources.packs`. Ein für ältere Clients aufbewahrtes Paket muss über den aktuellen Katalog nicht mehr installierbar sein.

[Downloads und ZIP-Imports](../../../README.md#readme-offline) · [Syntaxmodelle](../../../README.md#readme-syntax-tree) · [Modellneuinstallation](../../../scripts/tree-neural/README.md) · [Packager](../../../scripts/resource-packs.mjs)
