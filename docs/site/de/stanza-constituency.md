---
title: "Stanza-Modelle für englische Konstituentenbäume"
description: "Prüfe das PTB3-Modell, die Zeichenmodelle und Wortvektoren, die Umwandlung in ONNX und die zusätzlich benötigte UDPipe-Installation."
---

Der optionale Browser-Engine verwendet den englischen PTB3-revisierten Character-LM-Checkpoint von Stanford NLP, beide 1-Billion-Character-Modelle, sowie die ConLL17-Wortvektoren des Checkpoints, begrenzt auf die konfigurierten 250,000 Einträge. Die [Stanford-Modell-Repository-Datei](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) gibt Apache-2.0 an. [Lizenz von Stanza](../../../public/licenses/stanza/LICENSE).

Der Lingfern-Port wandelt die neuronalen Operationen in ONNX um und quantisiert ausgewählte Gewichte auf signierte 8-Bit-Speicher. Der Browser behält Stanza's in-Ordnre-greedy-Übergangsbeschränkungen. Der separat installierte UDPipe-Paket liefert Wörter und Penn Treebank-POS-Taggen. Der Parser emittiert neither Bewegungslinks noch Spuren. Der Editor überprüft die Wortschutz und behält den bestehenden Regelnbaum bei der Existenz von Bewegungen.

Das Modell läuft lokal mit der CPU-WebAssembly-Version von [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [MIT-Lizenz](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) und [Drittparteiliche Hinweise](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
