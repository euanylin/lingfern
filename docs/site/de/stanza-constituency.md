---
title: "Stanza-Modelle für englische Konstituentenbäume"
description: "Wie Stanza Wörter zu Phrasen zusammenfasst und welches Modell die Wortarten liefert."
---

Installiere auch [UDPipe](../../../public/resources/tree-parser-v1/README.md) für die Wortgrenzen und die Wortartentags der Penn Treebank. Stanza gruppiert die Wörter zu Phrasen. Der Editor gleicht die Wörter mit dem Originalsatz ab und kann im Baum des Modells Bewegungsspuren ergänzen. Besteht der Baum die Prüfung nicht, versucht der Editor es mit dem nächsten verfügbaren Parser oder greift auf die integrierten Regeln zurück.

Der lokale CPU-Worker nutzt den Checkpoint PTB3-revised, zwei 1billion-Zeichenmodelle und 250.000 Einträge der englischen CoNLL-Wortvektoren. Für einige Gewichte verwendet ONNX vorzeichenbehaftete 8-Bit-Werte. Die Analyse folgt den In-Order-Übergangsregeln von Stanza.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL-Wortvektoren](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Hinweise](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
