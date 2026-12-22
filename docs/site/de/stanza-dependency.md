---
title: "Englische Dependenzanalyse mit Stanza"
description: "Prüfe die Quellen und Lizenzen des englischen Dependenzmodells und seiner Trainingsdaten."
---

Dieser optionale Paket verwendet die englischen Checkpoints von [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) aus den Stanza-Ressourcen v1.15.0. Die [Modellrepository](https://huggingface.co/stanfordnlp/stanza-en) deklariert Apache-2.0. [Stanza Hinweis](../../../public/licenses/stanza/LICENSE) · [Apache Lizenz 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern konvertiert den EWT-Tagger ohne Zeichen-LM und den Graph-Parser in ONNX, quantisiert ausgewählte Parameter und teilt einen zeilenquantisierten CoNLL-2017-englischen Vektortabelle zwischen den beiden Sitzungen. Der separate [UDPipe-Paket](../../../public/resources/tree-parser-v1/README.md) liefert Token-Grenzen und Lemmata. Ein lokaler Worker ordnet Anhängen zu und wählt einen einzeiligen Abhängigkeitsbaum aus, bevor der Editor diesen gegenüber dem ursprünglichen Satz validiert. Ferninference ist nicht erforderlich.

## Wortvektoren und nichtkommerzielle Nutzung {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka und Daniel Zeman (2017), [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. Der [ursprüngliche Eintrag](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) weist die Embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Die englische Untergruppe stammt aus den Vorbereitungsressourcen von [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern speichert das Wörterbuch und die 100-dimensionalen Zeilen als Metadaten und als signierte 8-Bit-Vektoren mit pro Zeile Skalierung. Die angepassten Embeddings behalten die Lizenz CC BY-NC-SA 4.0. Die Attributionsangabe wird beibehalten, Änderungen werden angegeben und nur für nichtkommerzielle Zwecke verwendet; die Anpassungen werden unter den gleichen Bedingungen geteilt. Der optionale Stanza-Constituency-Pack verwendet ebenfalls die CoNLL 2017 englischen Vektoren.
