---
title: "Englische Wortwurzeln, Affixe und Flexionsformen"
description: "Verfolge, wie der Analysator Wortfamilien durchsucht und anhand von Wortarten und Schreibvarianten mögliche Wortbildungswege gewichtet."
---

Die [Französisch](../../../public/licenses/french-morphology/README.md), [Italienisch, Spanisch und Portugiesisch](../../../public/licenses/romance-morphology/README.md) sowie [Deutsch, Russisch, Polnisch, Ungarisch und Finnisch](../../../public/licenses/paradigm-morphology/README.md) Analysatoren verwenden den gleichen Graph-Traversal. Jeder verknüpfte Hinweis enthält die Daten, Filter, Lizenzbedingungen und die Wiederaufbau-Schritte.

## Algorithmus {#algorithm}

Lingfern adapten die [Crosstem-Traversal](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) von Avinash Bhojanapalli. Mit der [ursprünglichen MIT-Nachricht](../../../public/licenses/english-morphology/Crosstem-MIT.txt) wird die Umsetzung begleitet. Lingfern behält die breitenspektrale Suche über Elternverbindungen und verwendet die Größe der englischen Familie als Rangsignal. Es verfolgt die Kategorie- und Anhängehistorie jedes Pfades, erlaubt es, dass mehrere Pfade auf die gleiche Basis treffen und rekonstruiert mittlere Konstituenten, Kompositionen und Inflectionen in TypeScript. Der Browser läuft ohne Python- oder Rust-Dienst.

## Daten {#data}

Der angepasste englische Morphologie-Index in `content/morphology-en.json` ist unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) verteilt. Die [vollständige Lizenz](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Quellmaterialien behalten ihre jeweiligen Bedingungen.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern verwendet [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) aus MorphyNet und die Beiträge der Wiktionary-Redakteure, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtert Schreibungsänderungen, prüft Kategorienübergänge, gruppiert lizenzierbare Stammformen nach Affixen und behält inflektive Ausnahmen.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [Englische Wortebene-Trainingsdaten](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Die Aufgabe integriert die Arbeiten der Wiktionary-Beiträger, UniMorph, MorphyNet und Universal Dependencies. Lingfern extrahiert Komponentengrenzen und prüft die Bestandteile anhand des Lexikons. Zusätzliche kombinierte Formen nutzen wiederkehrende Komponenten und wörterbuchbasierte Hinweise. Die Baumstruktur und die Kandidatensortierung sind Lingfern-Adaptationen.
- [Open English WordNet 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) und Princeton WordNet. Lingfern extrahiert Wortklassen, Inflectionen und lexikalische Beziehungen, um das Verzeichnis zu validieren und zu ergänzen. Weitere Informationen finden Sie in den [Wörterbuch-Zitierungen](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) und der [Lizenz von Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Build reproduzieren {#reproduction}

Platzieren Sie die folgenden vier öffentlichen Dateien in einem lokalen Verzeichnis außerhalb des Quellbaums. Der Compiler prüft vor der Verwendung ihre SHA-256-Digests.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Von der Projektwurzel aus führen Sie `node scripts/morphology-lexicon.mjs /path/to/files --check` aus, um den kompilierten Index byte für byte zu vergleichen. Omit `--check`, um ihn neu zu generieren. Der normale Build und die App verwenden den eingefrorenen Index. Beide funktionieren ohne diese Downloads.

## Evaluierung {#evaluation}

Führen Sie `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` aus, um konstituente Struktur, Anhängung, Schreibweise, Kategorie und Editor-Prüfungen durchzuführen. Führen Sie `node scripts/morphology-benchmark.mjs --index` aus, um die Wörterbuchrekonstruktion und Anhängungsverbindungen über die im Paket enthaltenen Ableitungen, Kompositionen und irregulären Formen zu überprüfen. Dazu gehören Ergebnisse mit einzelner Knoten, werden jedoch keine linguistischen Genauigkeiten geprüft.

Für eine separate Segmentierungsdiagnose speichern Sie die [SIGMORPHON English Testlabels](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) außerhalb des Quellbaumes und führen `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv` aus. Der Compiler liest diese Datei nie. Die Diagnose prüft exakte Sequenzen von Blätteretiketten auf kleinbuchstabenbehaftete ASCII-Wörter. Es gibt getrennte Angaben zu ersten und beliebigen Kandidaten. Die Quellen überlappen sich mit MorphyNet. Die Labels bewerten weder die Anordnung der Bindungen, die Wortklassen noch alternative Interpretationen. Insbesondere kann eine irreguläre Form ein einziges Oberflächensegment haben und ein anderes unterliegendes Lemma.
