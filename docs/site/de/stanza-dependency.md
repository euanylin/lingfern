---
title: "Stanza für die englische Dependenzanalyse"
description: "Wie Stanza jedem Wort einen Kopf zuordnet und welche Bedingungen für die Wortvektoren gelten."
---

Für englische Dependenzbäume versucht die automatische Auswahl zuerst Stanza. [UDPipe](../../../public/resources/tree-parser-v1/README.md) liefert Wortgrenzen und Lemmata. Der EWT-Tagger und der Graphparser bewerten mögliche Zuordnungen lokal. Der Editor vergleicht den Baum mit genau einer Wurzel mit dem Originalsatz.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Hinweise](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Wortvektoren und nichtkommerzielle Nutzung {#word-vectors-and-noncommercial-use}

Beide Stanza-Parser nutzen die englischen CoNLL-Vektoren. Jede Zeile hat 100 Dimensionen, vorzeichenbehaftete 8-Bit-Werte und einen eigenen Skalenfaktor. Für die bearbeiteten Vektoren gilt weiterhin [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Nenne die Quelle und Änderungen, nutze die Vektoren nur nichtkommerziell und gib Bearbeitungen zu denselben Bedingungen weiter.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
