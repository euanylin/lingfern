---
title: "Lesetexte und Wikiquote-Auszüge mit der Colab CLI"
description: "Verarbeite Passagen und Zitate getrennt, begrenze die Stichprobe öffentlicher Daten und kontrolliere die Quellenangaben vor der Übernahme."
---

Beachte die [Korpusvorgaben](../../../content/corpus/README.md#review-scope) zu Datenschutz, Hardware, Stichproben und Abnahme. Wie du lokale Pakete erstellst, steht unter [Community-Inhalte](../../../community-content.md). Bewahre die Erfassungsmanifeste für Wikiquote, die Hashwerte der Quellen und die Ausschlussentscheidungen unter `private/wikiquote/` auf.

## Verarbeitung öffentlicher Daten eingrenzen {#prepare-a-scoped-public-workload}

1. Prüfe Nutzungsrechte und Sperrvermerke, bevor du Material aus den [Quellennachweisen](../../../content/corpus/README.md#recovery-and-provenance) auswählst. PG4710 bleibt gesperrt. Lade PG4710 nicht hoch. Lade nur öffentliche Eingaben hoch, die ausdrücklich auf der Freigabeliste stehen.
2. Prüfe die Ein- und Ausgaben des Steuerskripts. Für Wikiquote gelten die unten aufgeführten Skripte zum Packen und Ausführen, die Freigabelisten für Ausgaben und Werke sowie der exakte Textabgleich.
3. Der erste Befehl prüft das vorhandene Wikiquote-ZIP. Fehlt es, hänge `--inputs private/wikiquote/colab/inputs` an den Befehl an. Stelle in diesem separaten Verzeichnis die festgelegte Datei `content/corpus/gutenberg.json` mit 35 Büchern, `content/corpus/raw/` und die Eingaben unter `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`) aus geprüften Kopien wieder her. Lass das Arbeitskorpus unverändert. `--self-test` prüft lokal mit synthetischen ZIP-Dateien Archivpfade, Manifest, Dateiinhalte und den Schutz vor dem Überschreiben von Ergebnissen. Der Test des Zitatparsers läuft in der Cloud.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Vergleiche die Hashwerte des erzeugten Pakets und des Manifests mit den im Steuerskript hinterlegten Werten. Halte die lokale Selbstprüfung und die Nachweise für die Ausführung in der Cloud getrennt.

Für Lesetexte außerhalb von Wikiquote benötigen die drei Skripte die archivierten Quelldateien, Lizenzen und Quellenverzeichnisse. Kopiere `reading-expansion-colab.py` unverändert nach `/content/reading-expansion-colab-scope-reviewed.py`, bevor du `reading-expansion-additional-colab.py` oder `reading-expansion-scope-colab.py` ausführst. Die Prüfung ist auf die 2.424 festgelegten Absätze und die zugehörigen Metadaten des Quellenverzeichnisses beschränkt. Prüfe Quellen und Nutzungsrechte für neues Material gesondert.

## In der für diese Aufgabe reservierten Umgebung ausführen {#execute-on-a-task-owned-runtime}

Nutze die eingerichtete Colab CLI und die private Statusdatei `private/colab-cli/sessions.json`. Lies die Hilfe der installierten CLI. Prüfe, ob die Laufzeitumgebung zu dieser Aufgabe gehört und in welchem Zustand sie ist. Setze erst dann `LINGFERN_COLAB_SESSION` auf die Sitzungs-ID der Aufgabe. Halte Zugangsdaten geheim und binde Drive nicht ein.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Prüfe in der Cloud die Integrität aller Quellen, wende die Ausschlüsse an und bereite das Material auf. Prüfe gegebenenfalls auch auf religiöse Inhalte. Bewahre die ursprünglichen Textgrenzen, die Zuordnung zu den ursprünglichen Zitaten und Werken sowie die genauen Lizenz- und Ausgabennachweise. Halte für jeden Kandidaten fest, ob er zugelassen, zurückgestellt oder ausgeschlossen wurde. Prüfe Bedeutung und Quelle gesondert. Ein struktureller Treffer allein reicht für die Aufnahme eines Zitats nicht aus.

Bewahre bei einem Übertragungsfehler die geprüften Teile und den Nachweis des fehlgeschlagenen Versuchs auf. Nutze für große öffentliche Ein- und Ausgaben die Hilfsprogramme zur Übertragung in begrenzten Abschnitten. Lass die Integritäts- und Pfadprüfungen aktiviert und bewahre die in der Cloud erzeugten Ergebnisse auf. Warte vor einem Hardwarewechsel, bis die laufende Verarbeitung abgeschlossen ist.

## Ergebnisse abrufen, integrieren und Umgebung freigeben {#retrieve-integrate-and-release}

Rufe über die CLI das Archiv, das Dateimanifest, die Hashwerte des Codes, die Protokolle zu Ausschlüssen und Herkunft sowie die Ausführungs-, Geräte- und Zeitnachweise ab. Prüfe alle Teile, das wieder zusammengesetzte Archiv, jede enthaltene Datei und alle verfügbaren offiziellen Prüfsummen der Eingaben. Gleiche Ein- und Ausgaben vollständig ab. Bewahre auch die Originale fehlgeschlagener und zurückgestellter Fälle auf.

Übernimm nur geprüfte Ergebnisse mit belegten Nutzungsrechten in die bestehende Verarbeitung von Themen und Ressourcen. Prüfe die Nachweise für die Cloud-Ausführung. Führe danach die einschlägigen Prüfungen für Quellen, Pakete, Generierung, Bewertung, installierte Inhalte, Offline-Nutzung und Wiederherstellung durch. Halte bei der regulären Aufgabenerstellung die Wikiquote-Obergrenze pro Sitzung ein.

Gib nur die für diese Aufgabe reservierte Laufzeitumgebung frei. Warte damit, bis du alle benötigten Ergebnisse sicher abgerufen und geprüft hast und dort keine Prozesse mehr laufen.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Dokumentiere die tatsächliche Ausführung, den Abruf und die Freigabe der Laufzeitumgebung mit Datum im privaten Protokoll. Prüfe vor jeder genehmigten Veröffentlichung die Nutzungsrechte und die Produktfreigabe getrennt.
