---
title: "Englisches Hörmaterial in Colab aufbereiten"
description: "Wähle das Verfahren nach Aufnahmequelle, bereite Audiodateien in einer eigenen Laufzeitumgebung vor und prüfe die Grenzen für Datensätze wie FLEURS."
---

Nutzen Sie den konfigurierten Colab-CLI und einen autorisierten Task-Own Runtime. Folgen Sie den [Korpus-Begrenzungen](../../../content/corpus/README.md#review-scope) für öffentliche Eingaben, Privatsphäre, Hardware und Akzeptanz. [Community-Inhalte](../../../community-content.md) verwalten die lokale Verpackung. Prüfen Sie Manifest- und Code-Hashes beim Interpretieren von Vorbereitungsprotokollen.

## Verfahren je nach Quelle wählen {#choose-a-source-specific-pipeline}

Lesen Sie die Eingabemanifeste und Quellenhalter. Wiederherstellen Sie Akquisitionen, die den benötigten Bytes und dem Umfang entsprechen.

| Bereich | Bestehende Stufen in Abhängigkeitsreihenfolge |
|---|---|
| LibriSpeech Test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Offizielle Agentur-Programm/Audio-Paare gefixt | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Englisch | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Die Akquise behält alle gehaltenen Kandidaten |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Nutzen Sie `--partition train-clean-360` für entsprechende Skalierungsstufen |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Vollständige Original-FLAC, Transkripte, Metadaten, Ausgabe und Rechtsnachweise behalten. Alle Originaldateien vollständig entschlüsseln und die Skripte mit festem offiziellen Host, Extraktions- und Identitäts- sowie Quellvoraussetzungs-Schutz versehen.

Unabhängige ASR ist diagnostisch. Notieren Sie die Modellrevision, die Datei-Hashes, Abhängigkeiten, Einstellungen und das Gerät. Behalten Sie `word_timestamps=True`, deaktivierten VAD und die Beam-Größe 1 im bestehenden Skalierungsmodell, es sei denn, es besteht neue vergleichende Evidence für eine genehmigte Änderung. Cache-Abfragen nur dann verwenden, wenn Model, Optionen und Quellhashes übereinstimmen. Hardware auswählen basierend auf gemessener Durchsatzleistung.

## Aufbereitetes Audiomaterial prüfen {#qualify-prepared-audio}

Bewahren Sie Kandidaten als privat und offen für die Quellenzulassung. Speichern Sie die ursprüngliche Arbeit und den genauen Text, trennen Sie regionale Texte und Aufnahme-Rechte, stellen Sie eine kontinuierliche Transkription/Belege-Alignment her, führen Sie eine vollständige Dekodierung, Proben- und Zeitgrenzen, technische Margen und Quellkontexte. Behalte ganze stark religiöse Werke und ungelöste Kontexte wie ursprünglich festgelegt. Prüfe Musik von Agenturen und externe Stimmen separat. Behalte die Großbuchstaben-Transkripte und binden den angezeigten Text an die exakten ursprünglichen Segmente. Vermeide Zusammenfügen oder Auffüllen.

Prüfe geeignete Unterrichts- und Bewertungsmöglichkeiten, eindeutige ursprüngliche Wurzeln für die gleiche Operation, sowie die Installation des Offline-Abspul-Moduls, Suche und Antwortspeicherung/Erholung. Notiere das tatsächliche Gerät und die Testumgebung. ASR-Vertrag, Decodierung, Datensatzlizenzierung und Wiedergabe umfassen jeweils nur ihren eigenen Umfang. Speichern Sie Audition-Metadaten und Quellenhaltungen. Die Zulassung nutzt die Quellen, Rechte, Ausrichtung, Medien und Unterrichtsprüfungen, die hier aufgeführt sind.

## Umfang der öffentlichen englischen FLEURS-Daten {#fleurs-english-public-input-scope}

Die [öffentliche Allowlist](../../../scripts/fleurs-listening-allowlist.json) regelt die Akquise. Jedes unterliegende Werk benötigt separate Rechte und Quellenbelege. Zähle nur die eindeutigen Werke nach der Identifizierung ihrer Wurzeln. Halte alle offenstehenden Einträge auf Eis. [Quellkarte](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Nur die festgelegte öffentliche Allowlist und die Verarbeitungsskripte auf die Task-Own Runtime hochladen; durch den konfigurierten Colab CLI ausführen, ohne Drive oder private Lernendeingaben:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Alle drei Partitionen sowie exakte Byte- und Hash-Konservierung erfordern. Quellarchivs, Metadaten, vollständige Decodierergebnisse, Datei- und Aufzeichnungs-Hashes, Ausnahmen, Code-Hashes und Aufgabenprotokolle erhalten. Das separat autorisierte `listening-fleurs-asr-colab.py --stage run --workers 4` verwendet nach der Überprüfung der Originaldateien und Metadaten festgelegte Diagnoseverfahren. Sein `--stage self-test` prüft lokale Grenzen. Halte Modell, Optionen, Abhängigkeiten, Quellbindung, erwärmte CPU/GPU-Proben, Fehler und Laufzeiten mit dem Ausführungsprotokoll fest.

Für die GPU-Diagnose prüfen Sie die CUDA- und cuDNN-Bibliotheken, die dem Laufzeitumgebung zugänglich sind, und führen Sie eine Warm-Up-Testphase mit dem genauen Modell durch. [Veröffentlichte GPU-Anforderungen](https://github.com/SYSTRAN/faster-whisper#gpu)

## Selbsttest und Nachweise aus der Cloud {#self-check-and-cloud-evidence}

Führen Sie `listening-scale-colab.py --stage self-test` in der Cloud aus, wo die tatsächlichen PyAV/Vollrahmen-Abhängigkeiten verfügbar sind. Trennen Sie die Akquisition, Text/Quelle, ASR, Codierung/Decodierung und semantische/Medien-Halt-Phasen voneinander, wobei jede Phase eigene Verarbeitungscode-Pfade/SHA und Zeiten enthält. Freezen Sie den Code der Phase „Freeze“ vor der Exportierung. Interrupte Aufgaben und unveränderliche Phasen-Ausgaben mit den Ausnahmen, die jeweils angewendet werden.

Begrenzte Hintergrund-/Übertragungshilfsfunktionen entsprechend einsetzen, ohne private CLI-Zustände zu ausgeben. Exportiere die komplette ursprüngliche Archive oder hash-begrenzten Quellteile zusammen mit den verarbeiteten Ausgängen, Manifesten, Ausnahmen, Quell- und Rechtsseiten sowie diagnostischen Hinweisen. `--data-only` ist eine unvollständige Abfrage der Quelldatei, keine volle Akzeptanz.

## Lokal abgerufene Dateien prüfen {#local-retrieval-verification}

Für die festgelegte Test-Clean-Archiv-Datei verwenden Sie Python 3.12+ und das entsprechende Test-Clean- Ledger:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

Agency-Exports erfordern eine exakte Validierung ihres Manifests/Member/Quellens/Audio/Rechtslage gegenüber den Ausgängen des Agency-Drivers; führen Sie den festen Test-Clean-Verifier auf sie nicht aus oder behandeln die allgemeine Archivintegrität als Quelleneinwilligung.

Für FLEURS vollständige Originaldateien und Nachweise:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Wenn der CLI-Transport für den großen Teil fehlschlägt, behalte die überprüften Teile. Hole die gleichen sechs offiziellen Archive/TSV-Bytes aus der festen Allowlist, überprüfe die genauen Cloud-/offiziellen Größen und SHA, und übergebe `--original-sources <verified-original-directory>` an die Prüfung. Dies ist ein byte-identisches Auslesen des ursprünglichen Inhalts, kein vor Ort durchgeführter Korpus-Vorverarbeitungsschritt. Die Prüfung überprüft alle Mitglieder der Beweise, jede vollständige ursprüngliche Datei und jedes ursprüngliche Audio-Mitglied, im Hinblick auf metadatenbasierte Diagnosen, wobei ungelöste Wurzeln und Haltepunkte erhalten bleiben. Private Originals und Cloud-Beweise benötigen eine separate Wiederherstellung; Projekt-Snapshots enthalten sie nicht.

Für den Skalenerexport:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Für train-clean-360, passe `--partition train-clean-360` an Kandidaten weiter, exportiere und lokale Prüfung durchführen. Freeze die tatsächliche Akquise, Text, ASR und Kandidatscode sowie alle Hilfsmittel vor dem Export, einschließlich jeder wiederhergestellten Phase. Nutzen Sie einen neuen Zielordner und überprüfen Sie jede Komponente, die neu erstellte ZIP-Datei, jedes einzelne Mitglied und den offiziellen ursprünglichen Digest. Eine byte-identische offizielle Archive, die lokal abgerufen wurde, dient als Quellbeweis. Speichere das Ergebnis jedes ursprünglichen und der gehaltenen Clip aus der endgültigen Vorbereitung und Themengruppe.

Nach Abruf und Überprüfung der erforderlichen Ausgaben wird nur die laufende Runtime des Aufgabenbereichs freigegeben. Der tatsächliche Job und der Release-Zustand werden dokumentiert. Quellen, die genehmigt wurden, dürfen ausschließlich über das genehmigte Paket- und Release-Verfahren veröffentlicht werden.

## Downloads fortsetzen und Herkunft von FLORES weiter prüfen {#download-recovery-and-flores-provenance-continuation}

Falsche Hash-Werte teilweise speichern und bestehende Originaldateien beibehalten. Die Fahrzeug- und Decodierhash-Werte gegenüber der Laufmanifest-Datei überprüfen.

`listening-fleurs-provenance-colab.py --stage inspect` ruft die offizielle FLORES-Original-Archiv- und feste-Commit-Rechtsdokumentation ab, prüft alle tar-Elemente und speichert das Archiv. Prüfe den Metadatenspalte-Header vor `--stage map`, der die Literal `rawTranscription` verbindet und unpaarige und unsichere Zeilen beibehält.

## Originalbücher und Übertragung prüfen {#original-book-and-transfer-checks}

Führen Sie `python3 scripts/listening-original-text-colab.py --self-test` vor dem Wiederstart der unterbrochenen Bucherstellung aus. Fehlende Quellen werden ausgelassen. Bereiten Sie einen überprüften Prüfsummenwert für den teilweisen Wiederherstellungsvorgang und einen unabhängig erfassten Manifest-SHA für lokale Skalierungsprüfungen bereit. `--data-only` lässt die Prüfung der ursprünglichen Mitglieder offen.
