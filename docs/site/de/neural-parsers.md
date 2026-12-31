---
title: "Neuronale Parserpakete neu erstellen"
description: "Vergleiche Abhängigkeiten von Stanza und Hol-CCG, bestimme die benötigten Eingabedateien und prüfe, ob sich die Browserpakete reproduzieren lassen."
---

Der [Editor](../../../docs/structure-tree.md#选择英语离线分析器) wählt je nach Baumtyp einen der installierten englischen Parser aus. Die beiden Stanza-Pakete erfüllen unterschiedliche Aufgaben. Beide erfordern das UDPipe-Paket, ebenso AJ-BERT. Hol-CCG verwendet seinen eigenen Tokenisierer. Die [lokalen morphologischen Wörterbücher](../../../docs/tree-analyzers.md) werden separat von diesen Syntaxmodellen bereitgestellt.

Auf unterstützten Geräten wählt die automatische Auswahl vorzugsweise einen vollständig installierten [AJ-BERT-Parser](../../../scripts/tree-neural/aj-bert/README.md) für englische Konstituentenbäume. Das 24-Schichtmodell verwendet eigene WebAssembly-Kernel, neun gepackte Parameterdateien und eine separate UDPipe-Installation. Die ONNX-Schritte unten umfassen die anderen Modelle.

## Eingaben für einen identischen Build {#inputs-for-an-exact-rebuild}

- Hol-CCG verwendet den [festgelegten Quellcode](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), den [RoBERTa-base-Checkpoint](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) und die Baumbankregeln des ursprünglichen Modells.
- Das Stanza-Modell für die Konstituentenanalyse verwendet die [festgelegte Version der englischen Modelldateien](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). Gib als Checkpoint-Verzeichnis das lokale Modellverzeichnis `en` an, das `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, `forward_charlm/1billion.pt` und `backward_charlm/1billion.pt` enthält.
- Für die Dependenzanalyse verwendet Stanza eine [andere Version des englischen Modells](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Lege `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt` und `pretrain/conll17.pt` in einem separaten `en`-Verzeichnis ab. [Der Exporter](../../../scripts/tree-neural/export_dependency.py) prüft vor dem Laden die SHA-256-Prüfsummen aller drei Dateien.
- Installiere die Python-Abhängigkeiten von Stanza und Hol-CCG in getrennten lokalen Umgebungen. Verwende beim Laden nativer Modelldateien nur die überprüften Checkpoints der vorgegebenen Versionen.
- Beide Stanza-Pakete verwenden die Wortvektoren von CoNLL 2017. Prüfe [deren Nutzungsbedingungen](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) getrennt von der Apache-2.0-Angabe im Modellrepository. Gleiche vor der Veröffentlichung den geplanten Einsatz und die Weitergabe mit [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) ab.
- Der Browser verwendet die festgelegte WASM-Version von ONNX Runtime Web für die CPU und die Tokenizer von Hugging Face. Die eingebetteten Module sind `dist/ort.wasm.bundle.min.mjs` und `dist/tokenizers.min.mjs`, wobei die Quell-Map-Verweise entfernt wurden. Verwende die Originaldatei `dist/ort-wasm-simd-threaded.wasm` aus demselben npm-Build von ONNX Runtime. Beim Packen führt Node das Skript `scripts/portable-wasm.mjs` aus. Es prüft den Hash der Eingabedatei und ersetzt Build-Pfade in Diagnosemeldungen durch gleich lange relative Pfade. Der ausführbare Code und die Modellgewichte bleiben unverändert.

## Bereitstellen und prüfen {#stage-and-verify}

Erstelle separate Python-Umgebungen mit den entsprechenden Abhängigkeiten.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Verwende die entsprechenden WASM-, Bundle- und Tokenizer-Dateien aus den festgelegten Browser-Paketen.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Führe jeden Exporter in seiner eigenen Python-Umgebung aus. Führe die Beispiele im Stammverzeichnis des Repositorys aus. Gib dabei die geprüften lokalen Eingabedateien und neue Export- und Staging-Verzeichnisse außerhalb der Anwendung an. `$ort_wasm` ist die ursprüngliche ONNX Runtime WASM-Datei. Für Hol-CCG muss `$checkpoint` auch die Tokenisierungsdateien enthalten.

Aktiviere die virtuelle Umgebung für Hol-CCG. Gib unten für `PYTHONPATH` den absoluten Pfad zum Verzeichnis an, das im festgelegten Quellstand das Paket `holccg` enthält. Derselbe Python-Interpreter prüft vor dem Export den Import und den Speicherort des Pakets.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

Der Worker für die englische Dependenzanalyse verwendet die ursprüngliche UDPipe-Ausgabe für Wortgrenzen, Lemmata und als Ersatzanalyse. Beide ONNX-Sitzungen nutzen dieselbe zeilenweise quantisierte Vektortabelle. Der Worker rekonstruiert nur die für diesen Satz benötigten Zeilen, überträgt die XPOS-Indizes des Taggers in das Vokabular des Parsers und dekodiert einen Spannbaum mit genau einer Wurzel und maximalem Gesamtgewicht. Siehe die [Pakethinweise](../../../public/resources/tree-dependency-v1/README.md) und die [Tests des Decoders](../../../tests/tree-dependency-decoder.test.mjs). Halte Graph, Metadaten, Vektorblöcke und Laufzeitumgebung zusammen. Um lokal zu UDPipe zurückzukehren, entferne unter „Offline-Inhalte“ nur das Stanza-Paket für die Dependenzanalyse. Das eigenständige UDPipe-Paket funktioniert weiterhin.

Bewahre beim Einbinden eines geprüften Pakets die README-Datei mit den Quellenangaben und die Lizenzen auf. Erstelle mit `npm run offline:manifest` und `npm run resources:catalogue` das Offline-Manifest und den Laufzeitkatalog neu. Wiederhole dann die Tests mit unverarbeiteten Sätzen und dem Offline-Editor. Die Downloads von Stanza und Hol-CCG in der Bibliothek werden einzeln geprüft. Siehe [Ressourcenpakete](../../../community-content.md#reference-resources) und [Regressionstests für die neun Ansichten](../../../tests/tree-nine-form-audit.test.ts).
