---
title: "Englische Wortwurzeln, Affixe und Flexionsformen"
description: "Verfolge, wie der Analysator Wortfamilien durchsucht und anhand von Wortarten und Schreibvarianten mögliche Wortbildungswege gewichtet."
---

Die Analysatoren für [Französisch](../../../public/licenses/french-morphology/README.md), [Italienisch, Spanisch und Portugiesisch](../../../public/licenses/romance-morphology/README.md) sowie [Deutsch, Russisch, Polnisch, Ungarisch und Finnisch](../../../public/licenses/paradigm-morphology/README.md) durchlaufen den Graphen auf dieselbe Weise. Die verlinkten Hinweise erläutern Datenquellen, Filter, Lizenzen und den erneuten Aufbau der Wörterbücher.

## Algorithmus {#algorithm}

Lingfern verwendet eine angepasste Form der [Graphensuche von Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) von Avinash Bhojanapalli. Der [ursprüngliche MIT-Lizenzhinweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt) liegt bei. Die Breitensuche folgt den Verweisen auf übergeordnete Knoten. Die Größe der englischen Wortfamilie fließt in die Rangfolge ein. Jeder Pfad hält Wortart und Reihenfolge der Verknüpfungen fest. Mehrere Pfade können zur selben Basis führen. TypeScript rekonstruiert Zwischenkonstituenten, Komposita und Flexionsformen. Der Browser benötigt keinen Python- oder Rust-Dienst.

## Daten {#data}

Der angepasste englische Morphologieindex in `content/morphology-en.json` und die daraus abgeleitete Tabelle für die Wörterbuchsuche in `src/shared/dictionary-inflections.json` stehen unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Der [vollständige Lizenztext](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Für das Ausgangsmaterial gelten die jeweiligen Lizenzbedingungen.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Die [englischen Daten](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) von MorphyNet und den Mitwirkenden von Wiktionary stehen unter [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtert Schreibvarianten, prüft Wortartwechsel, ordnet geeignete Basen nach Affixen und behält unregelmäßige Flexionsformen bei.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [Englische Wortebene-Trainingsdaten](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Die Aufgabe integriert die Arbeiten der Wiktionary-Beiträger, UniMorph, MorphyNet und Universal Dependencies. Lingfern extrahiert Komponentengrenzen und prüft die Bestandteile anhand des Lexikons. Zusätzliche kombinierte Formen nutzen wiederkehrende Komponenten und wörterbuchbasierte Hinweise. Die Baumstruktur und die Kandidatensortierung sind Lingfern-Adaptationen.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) und Princeton WordNet. Lingfern nutzt Wortarten, Flexionsformen und lexikalische Beziehungen, um den Index zu prüfen und zu ergänzen. Siehe [Quellen des Wörterbuchs](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) und [Lizenz von Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Build reproduzieren {#reproduction}

Lege die folgenden vier öffentlichen Dateien in einem lokalen Verzeichnis außerhalb des Quellbaums ab. Der Compiler prüft vor der Verwendung ihre SHA-256-Digests.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Führe im Projektverzeichnis `node scripts/morphology-lexicon.mjs /path/to/files --check` aus, um den kompilierten Index Byte für Byte zu vergleichen. Lass `--check` weg, um ihn neu zu erstellen. Der reguläre Build und die App verwenden den im Repository enthaltenen Index und funktionieren ohne diese Downloads.

## Evaluierung {#evaluation}

Führe `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` aus, um Konstituentenstruktur, Verknüpfungen, Schreibweise, Wortart und Editorfunktionen zu prüfen. Mit `node scripts/morphology-benchmark.mjs --index` prüfst du, ob sich die Schreibweise rekonstruieren lässt und die Verknüpfungen bei den mitgelieferten Ableitungen, Komposita und unregelmäßigen Formen stimmen. Die Prüfung umfasst auch Ergebnisse mit nur einem Knoten. Sie misst keine linguistische Genauigkeit.

Speichere für eine separate Segmentierungsprüfung die [englischen Testannotationen von SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) außerhalb des Quellverzeichnisses und führe `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` aus. Der Compiler liest diese Datei nie. Bei Wörtern aus ASCII-Kleinbuchstaben prüft der Test die genaue Abfolge der Blattbeschriftungen. Er zählt Treffer bei der ersten und bei einer beliebigen Analyse getrennt. Ein Teil der Quellen überschneidet sich mit MorphyNet. Die Annotationen bewerten weder die Anfügungsreihenfolge noch die Wortarten oder alternative Lesarten. Ein unregelmäßiges Wort kann nur ein sichtbares Segment haben, dessen Form vom Lemma abweicht.
