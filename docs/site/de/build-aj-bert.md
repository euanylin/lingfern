---
title: "AJ-BERT erstellen und Offline-Inferenz prüfen"
description: "Erzeuge die komprimierten Modelldateien, vergleiche die numerischen Ergebnisse und teste die englische Konstituentenanalyse offline auf einem geeigneten Gerät."
---

Auf kompatiblen Geräten wählt die [automatische Auswahl](../../../public/tree-parser/README.md#aj-bert) AJ-BERT, sobald das Modell und UDPipe bereitstehen. Wähle für einen gezielten Vergleich den Parser im Editor ausdrücklich aus und prüfe am erzeugten Baum, welche Engine tatsächlich verwendet wurde.

Die beiden eigenen WebAssembly-Kernel, die neun Parameterdateien, das Vokabular und die Tensorbeschreibung bilden zusammen ein versioniertes Modell. Bewahre die [Modellhinweise und Lizenzdateien](../../../public/resources/tree-aj-bert-v1/README.md) zusammen mit dem Modell auf. Für die Wortartentags brauchst du nur das separate [UDPipe-Paket](../../../public/resources/tree-parser-v1/README.md). [Charniak](../../../public/resources/tree-constituency-v1/README.md) dient bei Bedarf als Ersatz. AJ arbeitet ohne Stanza, externe Vektoren oder Server.

## Paket reproduzieren {#reproduce-the-pack}

Verwende geprüfte lokale Eingabedateien außerhalb der öffentlichen und der zur Veröffentlichung bestimmten Verzeichnisse. Setze `inputs` auf das Verzeichnis, das die folgenden beiden Dateien enthält. Weder der Build noch die Tests laden einen Checkpoint aus dem Netz herunter.

| Datei | Quelle | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Autor-Checkpoint bei 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Verwende die [vorgegebene Werkzeugkette](../../../scripts/tree-neural/aj-bert/toolchain.json) und die installierten JavaScript-Abhängigkeiten des Projekts. Der Exporter prüft die Eingabedateien anhand ihrer Prüfsummen und lädt die Gewichte mit PyTorch im Modus „weights only“ auf der CPU. Er behält nur Inferenzparameter und Labels.

Führe die Befehle im Stammverzeichnis des Repositorys aus und verwende für `stage` ein neues privates Verzeichnis. Die Befehle `python`, `clang` und `zig` müssen die angegebenen Werkzeuge aufrufen. Die Compilerpfade lassen sich auch mit `--cc` und `--zig` angeben.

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

Der Build erzeugt mit dem Startwert 1220 insgesamt 320 synthetische Kalibrierungssätze in Gruppen zu je 16. Er behält die Schichten 0 bis 23 bei und verwendet zweite Momente, eine absteigende Reihenfolge nach Aktivierung, 1,5 % Dämpfung und Blöcke aus 128 Spalten. Die Skalierungsfaktoren jeder Zeile werden dreimal verfeinert. Für die Worteinbettungen und die sechs Hauptmatrizen je BERT-Schicht werden 3-Bit-Codes verwendet, für Positionstabellen, aufgabenspezifische Projektionen und Graphschichten 4-Bit-Codes. Skalierungsfaktoren, Bias-Werte und Normalisierungsparameter bleiben als Gleitkommazahlen erhalten. Die native Suche nach Skalierungsfaktoren behält die ursprüngliche Reduktionsreihenfolge von Fast Math bei. Bei der Attention-Berechnung im Browser sind das Zusammenfassen von Gleitkommaoperationen und Fast Math deaktiviert.

Die zusammengefügten Parameterdateien müssen 148.788.404 Byte groß sein und den SHA-256-Wert `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84` haben. Bei Abweichungen des Compilers oder der numerischen Ergebnisse ist eine neue Auswertung erforderlich. Überschreibe keine veröffentlichte Version. [Worker](../../../public/tree-parser/aj-bert-v1.js), [Decoder](../../../public/tree-parser/aj-bert-model-v1.js) und Manifest legen gemeinsam die Modellstruktur, die Kernel, das Vokabular und die Eingaben für die Wortarten fest. Ein neues Format erfordert kompatible, separat versionierte Skripte, Header-Regeln und Ressourcenpfade.

## Numerische Prüfungen und Offline-Abnahme {#numerical-checks-and-offline-acceptance}

Der letzte Befehl im obigen Block ruft `verify.mjs` auf. Das Skript prüft die Kernel-Arithmetik, das Entpacken der Bits und den Attention-Mechanismus. Es vergleicht die Wiederverwendung des Graphen mit einer vollständigen Neuberechnung und testet beide SIMD-Pfade mit synthetischem Text. Für eine schnelle Kernel-Prüfung übergib `--kernels` als zweites Argument nach dem Paketverzeichnis. Speichere für den optionalen Gleitkommavergleich in `$stage/speed.json` ein privates JSON-Array mit Datensätzen, die `id` und `text` enthalten. Bewahre alle einzelnen Sätze und Zwischenergebnisse im privaten Staging-Verzeichnis auf.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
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

`verify.mjs` prüft die WordPiece-IDs und die Positionen der Wortenden. `matchingFloatActions` zählt die Beispiele, bei denen die Modelle mit Gleitkomma- und mit quantisierten Gewichten beim Baumaufbau genau dieselbe Aktionsfolge erzeugen. Mit quantisierten Gewichten müssen die vollständige Neuberechnung des Graphen, die Wiederverwendung des zwischengespeicherten Graphen und der strikte SIMD-Lauf identische Bäume liefern.

Übergib für die Prüfung der 754 Beispiele an `benchmark.mjs` ein geordnetes Array von Einträgen mit `id` und `text` (oder `source`). Der F1-Wert wird nur berechnet, wenn jeder Eintrag auch `gold` im verschachtelten Penn-Format des [Auswertungsskripts](../../../scripts/tree-constituency-evaluation.mjs) enthält. Das Benchmark-Skript startet einen lokalen Loopback-Server, installiert die echten Pakete, schließt die Installationsseite und führt den Parser sowie den kompilierten Editor-Worker in einem offline geschalteten Chrome-Tab aus. Es gibt nur zusammengefasste Ergebnisse und Hashwerte aus. Setze `AJ_BENCH_PYTHON` auf einen Python-Interpreter mit psutil, um alle 25 ms den höchsten residenten Speicherverbrauch (RSS) eines einzelnen Renderer-Prozesses zu erfassen.

Verwende für die Zeitmessung eine separate Stichprobe aus allen 754 Beispielen.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

Halte bei allen Vergleichen dieselbe Satzreihenfolge ein. Nummeriere die 754 Fälle ab 1 und verwende für die Zeitmessung die Positionen 1–124, 430 und 452. Die erste Anfrage umfasst das Lesen des Modells aus dem Cache. Berechne für die übrigen 125 Messwerte den Median und das 95. Perzentil nach der Nearest-Rank-Methode. Wechsle die Reihenfolge der Modi AJ, Standard und Leichtgewicht über drei Durchgänge und starte für jeden Modus in jedem Durchgang einen neuen Browserprozess. Gib den Median und den schlechtesten Lauf getrennt an. Installation, Bearbeitung in der Ganzseitenansicht und Abbruch decken die [Browsertests](../../../tests/browser/tree-aj-bert.spec.ts) ab.

## Paketierung und Rollback {#packaging-and-rollback}

Bewahre die vier Dateien mit den Urheberangaben aus dem Versionsverzeichnis zusammen mit den 13 generierten Dateien auf. Trage jede Ersatzversion in die [Offline-Ressourcen](../../../scripts/offline-resources.mjs) ein, schließe sie von der [ZIP-Erstellung](../../../scripts/resource-packs.mjs) aus und führe `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` und `npm run resources:check` aus. Prüfe vor der Weitergabe die [Quellenangaben der Komponenten](../../../content/about-credits.json), die CSP und den [Leitfaden zur Veröffentlichung](../../../docs/release-runbook.md). Das Paket enthält weder den ursprünglichen Checkpoint noch den Zustand des Optimierers, Texte der Penn Treebank oder Evaluationsmaterial.

Um AJ-BERT lokal nicht mehr zu verwenden, wähle einen anderen installierten Konstituentenparser oder die integrierten Regeln. Das funktioniert offline und erhält bearbeitete Bäume und installierte Abhängigkeiten. Mit der automatischen Auswahl gilt wieder die übliche Reihenfolge. Bei einem Rollback biete die betroffene Version nicht mehr an. Lass kompatible Versionen im Cache unverändert und stelle die zuletzt geprüften Skripte gemeinsam mit dem zugehörigen Katalog wieder her. Fehlt das Paket oder ist es inkompatibel, weicht der Editor auf eine andere lokale Analyse aus, ohne eine Reparatur über das Netzwerk zu versuchen.
