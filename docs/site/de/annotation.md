---
title: "Satzsegmentierung und Annotation lokaler Korpora"
description: "Ermittle die Modelle für die einzelnen Schritte und prüfe Satzgrenzen, Wortarten und Abhängigkeiten im Kontext, bevor du die ausgewählten Passagen zusammenführst."
---

Prüfe Satzgrenzen, Wortarten und Abhängigkeiten im Kontext. Ein einzelnes Tag sagt weder aus, ob eine falsche Antwort als Ablenkung taugt, noch, welchem Lernniveau ein Text entspricht.

Die [Modellbeschreibung](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) nennt in den [Kompatibilitätsdaten](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) die unterstützten spaCy-Versionen. Bewahre die separaten Hinweise zur Bibliothek, zum Modell und zu den Quellen der Trainingsdaten zusammen mit dieser Datei auf.

Verwende eine isolierte Umgebung mit der festgelegten spaCy-Version und dem offiziellen Wheel des Modells. Die installierten Pakete sind in private/corpus/spoken/nlp-environment.txt aufgeführt. Führe den Befehl im Stammverzeichnis des Projekts aus.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Wähle einen neuen Ausgabepfad. Halte das Modell und die Begleitdateien privat. Lass den normalisierten Anzeigetext für die Berechnung der Zeichenpositionen unverändert.

## Endgültige Einbindung der Textauszüge {#final-passage-integration}

Annotiere nach Textänderungen die endgültigen Passagen erneut. Prüfe die Zeichenpositionen, die Nutzungsrechte am Ausgangsmaterial und die redaktionelle Verwendung, bevor du die Metadaten übernimmst. Behalte die Kennungen und Quellenangaben der Aufnahmen sowie alle Sperren wegen Qualitätsmängeln bei. [Tests der Textbereiche](../../../tests/reading-annotations.test.ts)
