---
title: "Stanza für die englische Dependenzanalyse"
description: "Finde die Quellen des EWT-Taggers, des Parsers und der gemeinsamen Wortvektoren. Prüfe die Rolle von UDPipe und die jeweiligen Lizenzbedingungen."
---

Dieses optionale Paket nutzt die [englischen Modelle von Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) aus den Ressourcen für Stanza v1.15.0. Im [Modellrepository](https://huggingface.co/stanfordnlp/stanza-en) ist Apache-2.0 als Lizenz angegeben. Siehe auch die [Hinweise zu Stanza](../../../public/licenses/stanza/LICENSE), die [Apache-Lizenz 2.0](https://www.apache.org/licenses/LICENSE-2.0) und [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern konvertiert den EWT-Tagger und den graphbasierten Dependenzparser ohne zeichenbasiertes Sprachmodell in das ONNX-Format und quantisiert ausgewählte Parameter. Beide Modelle nutzen dieselbe zeilenweise quantisierte Tabelle englischer Wortvektoren aus CoNLL 2017. Das separat installierte [UDPipe-Paket](../../../public/resources/tree-parser-v1/README.md) liefert Tokengrenzen und Lemmata. Ein Web Worker bewertet die möglichen Abhängigkeiten lokal im Browser und wählt einen Dependenzbaum mit genau einer Wurzel aus. Der Editor gleicht ihn mit dem ursprünglichen Satz ab. Für die Inferenz ist kein externer Server nötig.

## Wortvektoren und nichtkommerzielle Nutzung {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. Laut [Originaleintrag](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) stehen die Wortvektoren unter [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Die englischen Wortvektoren stammen aus den [Ressourcen für das Vortraining von Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern speichert das Vokabular als Metadaten und jeden 100-dimensionalen Vektor als vorzeichenbehaftete 8-Bit-Ganzzahlen mit einem eigenen Skalierungsfaktor pro Zeile. Für die bearbeiteten Vektoren gilt weiterhin CC BY-NC-SA 4.0. Die Urheber und Änderungen sind anzugeben. Die Nutzung ist auf nichtkommerzielle Zwecke beschränkt. Bearbeitungen dürfen nur zu denselben Bedingungen weitergegeben werden. Auch das optionale Stanza-Paket für die Konstituentenanalyse nutzt die englischen Wortvektoren aus CoNLL 2017.
