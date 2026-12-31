---
title: "Community-Kurse als ZIP für die Offline-Nutzung erstellen"
description: "Prüfe Herkunft, Lizenzen und Urheber, erstelle ein importierbares Kurspaket und kontrolliere die Lese- und Hörmaterialien für jedes Thema."
---

## ZIP-Datei installieren {#installing-a-zip}

Wähle in der [Bibliothek](https://lingfern.com/library) **Ressourcen importieren → ZIP importieren**. Du kannst bis zu 100 Archive mit jeweils höchstens 100 MiB auswählen. Lingfern prüft zuerst Anzahl und Größe der Dateien und kontrolliert und installiert dann jedes Archiv einzeln. Bei einem Fehler oder Abbruch bleiben bereits installierte Pakete erhalten. Prüfe die Anzahl und importiere nur die fehlenden Pakete erneut.

| Was du hast | Wo wird es eingesetzt? |
| --- | --- |
| Ein Thema oder eine Community-Lektion als ZIP-Datei | Importiere die ursprüngliche Datei in das Profil, das die Lektionen verwenden wird. Halte die ZIP-Datei für die Wiederherstellung bereit. |
| ZIP-Datei aus dem aktuellen öffentlichen Downloadkatalog | Importiere die Datei, ohne sie neu zu packen. Der Browser gleicht das Archiv mit dem Katalog ab und prüft die einzelnen Dateien. Alle Profile in diesem Browser nutzen die installierten öffentlichen Ressourcen gemeinsam. |
| Ressource mit dem Hinweis **Nur Direktdownload, keine ZIP-Datei** | Wähle die Ressource unter **Offline-Inhalte** aus und klicke auf **Herunterladen**. Das gilt für AJ-BERT, beide Stanza-Pakete und Hol-CCG. |
| Archiv eines Profils, des Schreibbereichs oder eines Begleiters | Je nach Inhalt unter [Backup](../../../README.md#readme-backup), in [Schreiben](../../../docs/writing.md#storage-and-exchange) oder im [Editor des Begleiters](../../../docs/growth.md) wiederherstellen. |

## ZIP für eine Community-Lektion erstellen {#building-a-community-lesson-zip}

Orientiere dich am [getesteten Beispielpaket](../../../tests/communityPack.test.ts) und am [Lektionsschema](../../../src/shared/content.ts). Lege die JSON-Dateien in UTF-8 direkt auf der obersten Ebene des ZIP-Archivs ab. Verwende Store oder Deflate. Füge Mediendateien mit ihrem Pfad hinzu, ohne übergeordneten Ordner und ohne eigene Verzeichniseinträge. Das [Prüfprogramm](../../../src/data/communityPack.ts) akzeptiert bis zu 2.000 Einträge und insgesamt 300 MiB entpackte Daten.

| Datei | Erforderliche Inhalte |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Setze `format` auf `lingfern-community-content`, `version` auf `1` und `language` auf `en`. Die `id` besteht aus 1–64 Zeichen (a–z, 0–9 und Bindestriche) und beginnt mit einem Buchstaben oder einer Ziffer. Gib unter `levels` die Zielniveaus der Lektionen und unter `materialCount` die Gesamtzahl der Materialien aller Lektionen an. Trage in `files` für jeden anderen Dateipfad die unkomprimierte Größe in `bytes` und den Hash `sha256` in hexadezimaler Schreibweise mit Kleinbuchstaben ein. |
| `sources.json` (≤ 1 MiB) | Liste 1–100 Quellen mit eindeutigen IDs auf. Jede Quelle benötigt `id`, `title`, `author`, `license` und `attribution`. Verwende für die optionale `sourceUrl` HTTPS. |
| `lessons.json` | Höchstens 5 MiB, 50 Lektionen mit eindeutigen IDs und insgesamt 100 Materialien. Jede Lektion braucht eine gültige `sourceId`, die Felder `teaching` und `workedExample` sowie mindestens zwei Materialien mit jeweils eigener `rootId`. Gib für jede Frage zum ersten Material genau drei Hinweise in `hints` an. Mehrsprachige Felder erfordern `en`, `zh-Hans` und `zh-Hant`. Nur mit einem geprüften Lese- oder Hörkorpus darf die Liste leer sein. |
| Optionale Einträge | `dictionary.json` (≤ 1 MiB) darf bis zu 1.000 Einträge mit Begriff, Definition, Beispiel und Quellen-ID enthalten. Verweise im Inhalt auf jede Mediendatei. Ihr Hash muss mit der Angabe im Manifest übereinstimmen. Verwende Pfade wie `media/clip-1.mp3` (≤ 20 MiB) oder `media/map.png` (≤ 2 MiB). |

Material-IDs, `rootId` und Aufgaben-IDs müssen innerhalb einer Lektion jeweils eindeutig sein. Die Grenzen in UTF-16-Codeeinheiten betragen 160 für Material-IDs, 85 für `rootId` vor dem Import und 80 für Aufgaben-IDs und `variantGroup`.

Antwortoptionen, Textbelege, Schritte einer Abfolge und Zeilenbeschriftungen müssen jeweils eindeutig sein. Zusätzliche Leerzeichen zählen nicht als Unterschied. Markiere für jede Lücke die genaue Stelle im Original. Jede zulässige Antwort muss das Wortlimit für diese Lücke einhalten.

Bei Ergänzungsaufgaben, Lückentexten und Tabellen muss die sichtbare Schreibweise als richtige Antwort gelten. Jeder Eintrag in `accepted` muss sichtbare Zeichen enthalten. Enthält ein kopiertes Wort ein bedingtes Trennzeichen oder einen unsichtbaren Zeilenumbruch, ergänze in `accepted` die Schreibweise ohne diese Zeichen. Lass den Quelltext unverändert, damit die Belegstellen stimmen.

Bei `completion` muss die vollständige Zahl einschließlich Vorzeichen mit der zitierten Textstelle übereinstimmen. `-US$5` und `US$-5` gelten als dieselbe Antwort. Gib daher unter `accepted` nur eine Schreibweise an. Die gemischte Zahl `2½` lässt sich auch als `2 1/2` schreiben. `21/2` steht für einundzwanzig Halbe.

Mehrere Lektionen können dieselbe `rootId` verwenden. Die Liste zeigt das Material einmal mit den Namen der zugehörigen Lektionen. Eine Auswahl darf bis zu 32 IDs enthalten. Die Einstellungen samt Themen und Fragetypen dürfen im JSON-Format höchstens 6.000 UTF-16-Codeeinheiten umfassen. Größere Lektionen lassen sich über die Aufgabenliste öffnen.

Wenn die automatische Auswahl einer Lektion mit vorgegebenen Aufgaben nicht alle Materialien abdeckt und alle Aufgaben zum Filter passen, kann die Übung die Originalaufgaben verwenden. Bei mehr als 10.000 Aufgaben erfolgt die Auswahl anteilig pro Material. Die erste und die letzte Aufgabe jedes Materials bleiben erhalten. Teilaufgaben bleiben zusammen. Die importierte Lektion bleibt vollständig.

Der Import prüft Verweise und Medien und kennzeichnet importierte Lektionen als Entwürfe. Ein erfolgreicher Import bestätigt nur die Dateikompatibilität. Prüfe die Nutzungsrechte und die Eignung für den Unterricht gesondert. Beachte bei speziellen Korpusformaten die vorgeschriebenen Hinweise.

## Lese- und Hörmaterial nach Thema herunterladen {#reading-and-listening-topic-downloads}

Bewahre die im [Korpusleitfaden](../../../content/corpus/README.md) geforderten Nachweise auf. Bevor du ein geändertes Referenzpaket neu erstellst, trage alle von unterstützten Clients noch benötigten älteren Fassungen in die [Aufbewahrungsliste](../../../content/retained-resource-packs.json) ein. Erstelle und prüfe die Pakete mit `npm run corpus:rebuild-packs` aus den geprüften Eingabedaten. Der Befehl löscht veraltete Archive.

Ändert sich der Inhalt eines ZIP-Archivs, verwende eine neue URL. Stelle die Dateien und den dazugehörigen Katalog gemäß der [Anleitung zur Veröffentlichung](../../../docs/release-runbook.md) gemeinsam in der Testumgebung bereit.

### Eingabedateien des Pakets reproduzieren {#reproducing-package-inputs}

Verwende den [Paketgenerator für Unterrichtskontexte](../../../scripts/teaching-source-packs.mjs) mit `private/corpus/teaching-contexts/inputs.json`. Bewahre für die [Themenerweiterung](../../../scripts/topic-expansion-packs.mjs) die Originalaufzeichnungen, wiederhergestellten Audiodateien, Urheberangaben, Zuordnungsdaten und [Prüfnachweise](../../../docs/history/README.md) getrennt von den Projektsicherungen auf. Prüfe die Eingaben vor dem erneuten Erstellen mit `--check`.

Setze bei der Stapelverarbeitung das geprüfte Exportverzeichnis des Datensatzes und die Anzahl der beibehaltenen Shards ein. Gleiche die erzeugten Bytes mit den verfügbaren Paketnachweisen ab.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Aufbau eines Themenpakets {#topic-package-structure}

[Datensätze für Lesetexte](../../../src/core/corpus.ts) · [Datensätze für Hörtexte](../../../src/core/spokenCorpus.ts) · [ZIP-Validierung](../../../src/data/zip.ts) · [Paketvalidierung](../../../src/data/communityPack.ts) · [Katalog](../../../src/shared/resourceCatalogue.ts)

Speichere jedes Zitat einzeln. Verwende für mehrere Aufnahmen desselben Werks dieselbe Werkkennung. Prüfe die Nutzungsrechte, die Tonqualität und die Belege für jede Frage getrennt. Bewahre die Prüfberichte auf und behalte bestehende Einschränkungen für die betroffenen Materialien bei. Mit den ursprünglichen ZIP-Dateien kannst du die Pakete nach der Wiederherstellung des Profils erneut installieren.

## Nachschlagewerke {#reference-resources}

Die [Prüfung öffentlicher Ressourcen](../../../src/data/resourcePack.ts) akzeptiert das aktuelle `lingfern-public-resources`-Archiv für eine im Katalog aufgeführte Gruppe und Version. Jede ZIP-Datei mit Nachschlagewerken darf höchstens 2.000 Einträge enthalten und bis zu 20 MiB komprimiert und 40 MiB entpackt belegen. Zähle `manifest.json` als einen Eintrag und rechne die Dateigröße zur entpackten Gesamtgröße hinzu. Für Gruppen, die ausschließlich per Direktdownload verfügbar sind, gelten diese ZIP-Grenzen nicht. Im [Laufzeitkatalog](../../../public/resources/catalogue.json) findest du unter `downloads.packs` die herunterladbaren ZIP-Dateien, unter `offline.groups` die Dateien der einzelnen Gruppen und unter `sources.packs` die Themenpakete. Ein für ältere Clients aufbewahrtes Paket lässt sich unter Umständen über den aktuellen Katalog nicht mehr installieren.

[Downloads und ZIP-Import](../../../README.md#readme-offline) · [Syntaxmodelle](../../../README.md#readme-syntax-tree) · [Modelle neu erstellen](../../../scripts/tree-neural/README.md) · [Paketwerkzeug](../../../scripts/resource-packs.mjs)
