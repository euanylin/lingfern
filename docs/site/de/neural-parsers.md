---
title: "Neuronale Parserpakete neu erstellen"
description: "Vergleiche Abhängigkeiten von Stanza und Hol-CCG, bestimme die benötigten Eingabedateien und prüfe, ob sich die Browserpakete reproduzieren lassen."
---

Der [Editor](../../../docs/structure-tree.md#选择英语离线分析器) wählt für jede Baumstruktur die installierten englischen Parser aus. Die beiden Stanza-Pakete erfüllen unterschiedliche Aufgaben. Beide erfordern das UDPipe-Paket, ebenso AJ-BERT. Hol-CCG verwendet seinen eigenen Tokenisierer. Die [lokalen Morphologie-Listen](../../../docs/tree-analyzers.md) werden separat von diesen Syntaxmodellen bereitgestellt.

Auf unterstützten Geräten wählt die automatische Auswahl vorzugsweise einen vollständig installierten [AJ-BERT-Parser](../../../scripts/tree-neural/aj-bert/README.md) für englische Konstituierungsbäume. Das 24-Schichtmodell verwendet direkte WebAssembly-Kerne, neun gepackte Schichten und eine separate UDPipe-Installation. Die ONNX-Schritte unten umfassen die anderen Modelle.

## Eingaben für einen identischen Build {#inputs-for-an-exact-rebuild}

- Hol-CCG verwendet die [Quellrevision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) und den [RoBERTa-base-Checkpoint bei 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). Die Baumregeln des Quellmodells werden verwendet.
- Stanza-Constituent verwendet die [angepinnten englischen Modelldateien](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Das Checkpoint-Verzeichnis ist das lokale `en` Modellverzeichnis, das `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt` sowie sowohl `forward_charlm/1billion.pt` als auch `backward_charlm/1billion.pt` enthält.
- Stanza-Abhängigkeitsmodell verwendet eine [trennbare englische Modellversion](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Legen Sie `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` und `pretrain/conll17.pt` in ein separates `en`-Verzeichnis ab. [Der Exporter](../../../scripts/tree-neural/export_dependency.py) prüft das SHA-256 aller drei Dateien vor der Ladeoperation.
- Stelle die Stanza- und Hol-CCG-Python-Abhängigkeiten in eigenen lokalen Umgebungen bereit. Nutze ausschließlich die überprüften, festgelegten Checkpoints beim Laden der native Modelfile.
- Prüfen Sie die [Vektorterme von CoNLL 2017](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) unabhängig von der Apache-2.0-Lizenzangabe des Modellarchivs. Beide Stanza-Pakete verwenden diese Embeddungen. Prüfen Sie vor der Freigabe den vorgesehenen Einsatz und die Verteilung gemäß [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Der Browser verwendet die festgepinnten ONNX Runtime Web-CPU-WASM-Version und Hugging Face Tokenizer. Die eingebetteten Module sind `dist/ort.wasm.bundle.min.mjs` und `dist/tokenizers.min.mjs`, wobei die Quell-Map-Verweise entfernt wurden. Verwende die Originaldatei `dist/ort-wasm-simd-threaded.wasm` aus demselben npm-Build von ONNX Runtime. Beim Packen führt Node das Skript `scripts/portable-wasm.mjs` aus. Es prüft den Hash der Eingabedatei und ersetzt Build-Pfade in Diagnosemeldungen durch gleich lange relative Pfade. Der ausführbare Code und die Modellgewichte bleiben unverändert.

## Bereitstellen und prüfen {#stage-and-verify}

Erstelle separate Python-Umgebungen mit den entsprechenden Abhängigkeiten.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Verwende die entsprechenden WASM-, Bundle- und Tokenizer-Dateien aus den festgelegten Browser-Paketen.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Führen Sie jeden Exporter in seiner eigenen Python-Umgebung aus. Aus dem Repository-Root zeigen die Beispiele auf überprüfte lokale Eingaben und frische Export- und Staging-Verzeichnisse außerhalb der Anwendung. `$ort_wasm` ist die ursprüngliche ONNX Runtime WASM-Datei. Für Hol-CCG muss `$checkpoint` auch die Tokenisierungsdateien enthalten.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Der englische Dependency-Worker verwendet die Wortgrenzen, Lemmata und den Fallback aus dem ursprünglichen UDPipe-Ausgabe. Die beiden ONNX-Sessions teilen eine Zeilenquantisierte Vektortabelle. Der Worker erweitert nur die Zeilen für diesen Satz, kartiert die XPOS-Indizes des Taggers in das Vokabular des Parsers und decodiert einen einstufigen Maximum-Spanning-Tree. Siehe die [Pack-Notiz](../../../public/resources/tree-dependency-v1/README.md) und [Decoder-Prüfungen](../../../tests/tree-dependency-decoder.test.mjs). Halten Sie Graph, Metadaten, Vektorküsten und Laufzeit zusammen. Um lokal zurückzugehen, entfernen Sie einfach den Stanza-Abhängigkeitspaket aus dem Offline-Inhalt. Das separate UDPipe-Paket funktioniert weiterhin.

Bei der Integration eines überprüften Paks werden dessen Attributions-README und -Lizenzen erhalten. Generiere den Offline-Manifest und den Laufzeitkatalog mit `npm run offline:manifest` und `npm run resources:catalogue`, und führe dann erneut die Prüfungen für den Roh-Satz und den Offline-Editor durch. Stanza und Hol-CCG verwenden individuell überprüfte Bibliotheken. Siehe [Ressourcenpakete](../../../community-content.md#reference-resources) und die [neunansichtlichen Regressionen](../../../tests/tree-nine-form-audit.test.ts).
