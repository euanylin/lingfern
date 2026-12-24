---
title: "Satzsegmentierung und Annotation lokaler Korpora"
description: "Ermittle die Modelle für die einzelnen Schritte und prüfe Satzgrenzen, Wortarten und Abhängigkeiten im Kontext, bevor du die ausgewählten Passagen zusammenführst."
---

Überprüfen Sie Satzgrenzen, Part-of-Speech-Labels und Abhängigkeiten im Kontext. Ein einzelner Tag kann allein keinen gültigen Störfaktor oder ein Lernniveau festlegen.

Die [Modellversion](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) enthält die erforderliche spaCy-Version in den [Kompatibilitätsmetadaten](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Halten Sie die Einzelangaben zu der Bibliothek, dem Modell und der Trainingsquelle neben diesem Dokument.

Mit einem isolierten Umfeld und der festgelegten spaCy-Version sowie der offiziellen Modell-Wheel reproduzieren. Die installierte Paketliste befindet sich in private/corpus/spoken/nlp-environment.txt. Aus dem Projektroot ausführen.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Ein neues Ausgabepath verwenden. Modell und Sidecars bleiben privat. Der exakte normalisierte Anzeigetext, der zur Berechnung der Abstände verwendet wurde, wird erhalten.

## Endgültige Einbindung der Textauszüge {#final-passage-integration}

Jede endgültige Passage nach Textänderungen erneuern. Prüfen Sie Offset, Quellenrechte und redaktionelle Nutzung vor Akzeptanz der Metadaten. Behalten Sie die Aufnahmeidentität, die Attribution und die Qualitätskontrolle. [Range-Tests](../../../tests/reading-annotations.test.ts)
