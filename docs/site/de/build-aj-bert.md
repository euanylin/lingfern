---
title: "AJ-BERT erstellen und Offline-Inferenz prüfen"
description: "Erzeuge die komprimierten Modelldateien, vergleiche die numerischen Ergebnisse und teste die englische Konstituentenanalyse offline auf einem geeigneten Gerät."
---

Auf unterstützten Geräten wird die [automatische Auswahl](../../../public/tree-parser/README.md#aj-bert) bei Verfügbarkeit sowohl des Modells als auch von UDPipe durch AJ-BERT durchgeführt. Für eine isolierte Vergleichsauswertung kann der Parser explizit im Editor ausgewählt werden, und anschließend kann das aktivierte Engine auf dem generierten Baum bestätigt werden.

Die zwei benutzerdefinierten WebAssembly-Kernels, die neun Parameter-Schichten, das Vokabular und die Tensorbeschreibung bilden eine versionsbasierte Modellversion. Speichern Sie die [Modell- und Lizenzdateien](../../../public/resources/tree-aj-bert-v1/README.md) mit dem Modell. Nur das separate [UDPipe-Paket](../../../public/resources/tree-parser-v1/README.md) ist für POS-Taggen erforderlich. [Charniak](../../../public/resources/tree-constituency-v1/README.md) bietet eine optionale Rückgabe. Der AJ-Pfad verwendet keine Stanza, externe Vektoren oder einen Server.

## Paket reproduzieren {#reproduce-the-pack}

Verifizierte lokale Eingaben außerhalb der öffentlichen und Release-Bäume verwenden. Setzen Sie `inputs` auf einen Ordner mit diesen beiden Dateien. Kein Build- oder Testschritt lädt einen Checkpoint.

| Datei | Quelle | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Autor-Checkpoint bei 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Der Referenzhost war macOS arm64 mit Python 3.13.14, torch 2.13.0, numpy 2.5.1, tokenizers 0.21.4, Apple clang 21.0.0 (clang-2100.5.3.3), Zig 0.14.1 und Node 24.24.0. Nutzen Sie die JS-Abhängigkeiten des Projekts. Der Exporter prüft die Eingabedigests vor der Ladung auf dem CPU mit dem nur-Gewichtsmodus von PyTorch. Er behält nur die Inferenzparameter und das Labelvokabular.

Starte vom Repository-Root. Nutze ein neues privates `stage`-Verzeichnis. Punkt `python`, `clang` und `zig` an die festgelegten Werkzeuge oder geben die Kompielperpfade über `--cc` und `--zig` an.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

Das Build erzeugt 320 synthetische Kalibrationsätze mit Seed 1220 in Batch-Größen von 16. Es behält die Schichten 0 bis 23 und verwendet zweite Momente, nach absteigender Aktivierung, 1.5%-Dämpfung, Blöcke von 128 Spalten und drei Zeilen-Skalierungsfeinabstimmungen. Embeddings und die sechs Hauptmatrizen pro BERT-Schicht verwenden 3-Bit-Codes. Positionstabelle, Aufgabenschätzungen und Graphschichten verwenden 4-Bit-Codes. Skalierungen, Bias-Werte und Normalisierungen behalten die Gleitkomma-Arithmetik. Der native Skalensuchalgorithmus verwendet die ursprüngliche schnelle Mathematik-Reduktionsreihenfolge. Die Browser-Attention-Implementierung deaktiviert Kontraktion und schnelle Mathematik.

Die erwartete Größe des konkatinierten Parameters beträgt 148,788,404 Bytes und der SHA-256 ist `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Compiler- oder numerische Unterschiede erfordern eine erneute Berechnung. Überschreibe keine veröffentlichte Version. Zusammen bestimmen der [Worker](../../../public/tree-parser/aj-bert-v1.js), der [Decoder](../../../public/tree-parser/aj-bert-model-v1.js) und der Manifest die Modellstruktur, Kernels, Vokabel und POS-Eingaben. Ein neuer Format erfordert kompatible, separat versionierte Skripte, Header-Regeln und Asset-Pfade.

## Numerische Prüfungen und Offline-Abnahme {#numerical-checks-and-offline-acceptance}

Befehl 1 überprüft Kernel-Arithmetik, Bit-Entpackung und Aufmerksamkeit, vergleicht dann die Wiederverwendung von Graphen mit vollständiger Neuberechnung und testet beide SIMD-Pfade an synthetischem Text. Verwenden Sie `--kernels` als zweiten Argument nach dem Verzeichnis „pack“ für eine schnelle Kernel-Prüfung. Für den optionalen Vergleich von Float-Werten verwenden Sie eine private JSON-Array von Aufzeichnungen mit `id` und `text`. Speichern Sie alle Satzebenen-Eingaben und Zwischenergebnisse im privaten Staging-Verzeichnis.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text}) => ({ id, leaves: treebankTokens(text) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

Der Float-Check vergleicht die WordPiece-IDs und die Wortenden. Ein Unterschied in den Graph-Aktionen zwischen Float- und quantisierten Gewichten wird separat gezählt. Der quantisierte vollständige Graph, der abgespeicherte Graph und der strenge SIMD-Run müssen übereinstimmen. Für die Akzeptanz im 754-Fall geben Sie die geordnete Array mit `id`, `text` (oder `source`) und optional `gold` im verschachtelten Penn-Format weiter, wie es vom [Projekt-Scorer](../../../scripts/tree-constituency-evaluation.mjs) verwendet wird. Der Skript startet einen Loopback-Server, installiert echte Pakete, schließt die Installationsseite und führt den Parser sowie den eingebauten Editor-Worker in einer offline-Chrome-Seite aus. Es gibt nur aggregierte Ergebnisse und Zusammenfassungen aus. Setze `AJ_BENCH_PYTHON` auf einen Python-Interpreter mit psutil, um den größten einzelnen Renderer-RSS alle 25 ms zu messen.

Die Timing-Probe verwendet ein-basierte Positionen 1–124, 430 und 452 in der 754-Fälle-Sequenz. Der erste Antrag umfasst das Lesen des abgespeicherten Modells. Berechne den Median und den nächstnahen Rang P95 auf den verbleibenden 125. Drehen Sie AJ, Standard- und Lightweight-Modi über drei neue Browser-Prozesse pro Modus. Melden Sie den Median und die schlechtesten Laufzeiten separat. Die Installation, das Bearbeiten im Vollbildmodus und die Abbrechung werden durch die [Browser-Tests](../../../tests/browser/tree-aj-bert.spec.ts) abgedeckt.

## Paketierung und Rollback {#packaging-and-rollback}

Bewahren Sie die vier Attributionsdateien aus dem Versionsverzeichnis zusammen mit den generierten 13-Dateien. Registriere jede Ersatzversion in [offline resources](../../../scripts/offline-resources.mjs), entferne sie aus der [ZIP-Generierung](../../../scripts/resource-packs.mjs) und führe `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` und `npm run resources:check` aus. Prüfen Sie vor der Verteilung die [Komponenten-Zuordnungen](../../../content/about-credits.json), die CSP und das [Release-Runbook](../../../docs/release-runbook.md). Das Paket enthält keine ursprüngliche Checkpoint-Datei, Optimierungs-Status-Datei, Text des Penn Treebank oder Bewertungsmaterial.

Um die lokale Verwendung von AJ-BERT zu beenden, wählen Sie einen anderen installierten Konstituensparser oder die integrierten Regeln. Dies funktioniert offline und speichert bearbeitete Bäume sowie installierte Abhängigkeiten. Zurück zur automatischen Auswahl, um die übliche Reihenfolge wiederherzustellen. Bei einer Release-Rollback-Operation wird die betreffende Version nicht mehr angeboten, die kompatiblen gelagerten Versionen werden intakt gehalten und die letzten überprüften Skripte und Kataloge werden wiederhergestellt. Ein fehlender oder inkompatibler Paket fällt auf lokale Parsing zurück, ohne Netzwerkreparatur.
