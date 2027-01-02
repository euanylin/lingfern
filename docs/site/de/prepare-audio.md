---
title: "Englisches Hörmaterial in Colab aufbereiten"
description: "Wähle das Verfahren nach Aufnahmequelle, bereite Audiodateien in einer eigenen Laufzeitumgebung vor und prüfe die Grenzen für Datensätze wie FLEURS."
---

Nutze die konfigurierte Colab-CLI und eine für diese Aufgabe genehmigte, eigene Laufzeitumgebung. Beachte die [Korpusvorgaben](../../../content/corpus/README.md#review-scope) zu öffentlichen Eingaben, Datenschutz, Hardware und Freigabe. Die lokale Paketerstellung ist unter [Community-Inhalte](../../../community-content.md) beschrieben. Prüfe beim Auswerten der Protokolle die Hashes von Manifest und Code.

## Verfahren je nach Quelle wählen {#choose-a-source-specific-pipeline}

Lies die Eingabemanifeste und prüfe, welche Quellen gesperrt sind. Bereits abgerufene Daten kannst du bei bytegenauer Übereinstimmung und gleichem Umfang wiederverwenden.

| Quelle | Reihenfolge der Verarbeitung |
|---|---|
| LibriSpeech test-clean sowie fünf Sendungen von NOAA und NASA mit den zugehörigen Aufnahmen | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Führe die Schritte im selben Arbeitsverzeichnis aus. Der letzte Schritt benötigt die Ergebnisse beider Quellen. Speichere das Skript für den Abgleich unter `/content/spoken-align.py` und lege `spoken-listening-clips.mjs` im selben Verzeichnis wie `listening-candidates-colab.mjs` ab. |
| FLEURS Englisch | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Alle Aufnahmen bleiben nach dem Abruf bis zur Prüfung gesperrt. |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Gib bei der Kandidatenauswahl, beim Export und bei der lokalen Prüfung `--partition train-clean-360` an. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Lege für `train-clean-100` und `train-clean-360` die Dateien `listening-scale-colab.py`, `listening-original-text-colab.py` und `listening-asr-colab.py` im selben Verzeichnis ab wie die übrigen Skripte für den jeweiligen Datensatz. Die automatische Spracherkennung benötigt für beide Datensätze eine CUDA-fähige GPU. Das Hauptskript für `train-clean-360` benötigt eine A100-GPU.

Bewahre vollständige FLAC-Originale, Transkripte, Metadaten, Angaben zur Ausgabe und Rechtenachweise auf. Dekodiere die Originale vollständig. Behalte die Prüfungen der Skripte zum festgelegten offiziellen Host, zum Entpacken, zur Dateiidentität und zu den Voraussetzungen der Quelle bei.

Die unabhängige Spracherkennung dient der Diagnose. Dokumentiere Modellrevision, Dateiprüfsummen, Abhängigkeiten, Einstellungen und Gerät. Behalte für das bestehende Modell `word_timestamps=True`, deaktivierte VAD und eine Beam-Breite von 1 bei, sofern keine geprüfte Änderung mit neuen Vergleichsdaten vorliegt. Verwende zwischengespeicherte Ergebnisse nur bei übereinstimmenden Prüfsummen für Modell, Optionen und Quelle. Wähle die Hardware anhand des gemessenen Durchsatzes.

## Aufbereitetes Audiomaterial prüfen {#qualify-prepared-audio}

Halte die Aufnahmen bis zur Freigabe der Quelle unter Verschluss. Dokumentiere Originalwerk und genauen Wortlaut. Prüfe die Rechte an Text und Aufnahme für jede Region getrennt. Erfasse den lückenlosen Abgleich zwischen Transkript und Belegen, die vollständige Dekodierung, Sample- und Zeitgrenzen, technische Toleranzen und den Kontext. Stark religiös geprägte Werke bleiben als Ganzes gesperrt, ebenso Material mit ungeklärtem Kontext. Prüfe Musik in den Sendungen der Behörden und Stimmen Dritter getrennt. Bewahre das Rohtranskript in Großbuchstaben auf und ordne den angezeigten Text den genauen Originalstellen zu. Vermeide das Zusammenfügen oder Auffüllen von Aufnahmen.

Prüfe die Eignung für Unterricht und Bewertung sowie die Verwendung verschiedener Originalwerke für dieselbe Übungsaufgabe. Teste nach der Installation offline die Wiedergabe, das Springen im Audio und das Speichern und Wiederherstellen von Antworten. Erfasse Gerät und Testumgebung. ASR-Übereinstimmung, Dekodierung, Datensatzlizenz und Wiedergabe belegen jeweils nur den eigenen Prüfpunkt. Bewahre Metadaten der Hörprüfung und Sperrvermerke auf. Vor der Freigabe müssen Quelle, Rechte, Zuordnung, Medien und didaktische Eignung geprüft werden.

## Umfang der öffentlichen englischen FLEURS-Daten {#fleurs-english-public-input-scope}

Die [öffentliche Freigabeliste](../../../scripts/fleurs-listening-allowlist.json) legt fest, was abgerufen werden darf. Für jeden zugrunde liegenden Artikel sind eigene Rechte- und Quellenbelege erforderlich. Zähle unterschiedliche Werke erst nach Ermittlung der Originale. Noch ungeprüfte Einträge bleiben gesperrt. [Datensatzbeschreibung](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Lege für einen neuen FLEURS-Lauf die Freigabeliste, das Erfassungsskript und `listening-scale-colab.py` unter `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/` ab. Führe dort die FLEURS-Befehle aus und bewahre die Dateien unverändert auf. Die Spracherkennung benötigt zusätzlich `listening-asr-colab.py` und eine A100-GPU, der Export benötigt `listening-scale-export.py`.

Lade nur die festgelegte öffentliche Freigabeliste und die Verarbeitungsskripte in die für diese Aufgabe reservierte Laufzeitumgebung hoch. Verwende die konfigurierte Colab-CLI ohne Drive und ohne private Eingaben von Lernenden.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Alle drei Teilmengen müssen vollständig vorliegen und inhaltlich bytegenau sein. Prüfe auch die Hashes. Bewahre Quellarchive, Metadaten, vollständige Dekodierergebnisse, Datei- und Datensatz-Hashes, Ausschlüsse, Code-Hashes und Auftragsprotokolle auf. Für `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` ist eine eigene Genehmigung erforderlich. Das Skript prüft zunächst Originale und Metadaten und führt die Diagnose mit der festgelegten Modellrevision aus. Die Option `--stage self-test` prüft die lokalen Grenzen. Protokolliere Modell, Optionen, Abhängigkeiten, Zuordnung zu den Quellen, CPU- und GPU-Stichproben nach dem Aufwärmen, Fehler und Laufzeiten.

Prüfe für die GPU-Diagnose den Zugriff der Laufzeitumgebung auf CUDA und cuDNN. Führe einen Aufwärmlauf mit dem tatsächlich verwendeten Modell aus und protokolliere ihn. [GPU-Anforderungen](https://github.com/SYSTRAN/faster-whisper#gpu)

## Selbsttest und Nachweise aus der Cloud {#self-check-and-cloud-evidence}

Führe `python3 -E listening-scale-colab.py --stage self-test` in einer Cloud-Umgebung mit den Abhängigkeiten für PyAV und die Tests mit vollständigen Frames aus. Trenne Abruf, Text- und Quellenprüfung, ASR, Kodierung und Dekodierung sowie Sperren wegen inhaltlicher oder technischer Probleme. Erfasse pro Phase den Pfad und SHA-Hash des tatsächlich verwendeten Codes sowie die Laufzeit. Fixiere den Code jeder Phase vor dem Export. Bewahre unterbrochene Aufträge, unveränderliche Ergebnisse und die jeweiligen Ausschlüsse auf.

Erstelle vor dem LibriSpeech-Export `processing-code/phase-code-manifest.json` im Auftragsverzeichnis. Für `train-clean-100` ist das `/content/lingfern-listening-scale-20261009`, für `train-clean-360` ist es `/content/lingfern-listening-diverse-20261011/librispeech-360`. Jede Phase (`acquire`, `text`, `asr`, `candidates`) erhält ein JSON-Objekt. Trage unter `path` den mit `processing-code/` beginnenden relativen Pfad des tatsächlich ausgeführten Skripts ein und unter `sha256` dessen Hash in Kleinbuchstaben.

Begrenze bei Bedarf eingesetzte Hintergrund- und Übertragungsprozesse. Gib keine privaten CLI-Daten aus. Exportiere das vollständige Originalarchiv oder die durch Hashes gesicherten Teile samt Ergebnissen, Manifesten, Ausschlüssen, Quellen- und Rechteseiten und Diagnosebelegen.

Führe für FLEURS `python3 -E listening-fleurs-export.py --stage export` in Colab aus, sobald die Diagnosedaten für alle drei Teilmengen vorliegen.

## Lokal abgerufene Dateien prüfen {#local-retrieval-verification}

Ersetze die Beispielpfade durch private Pfade und wähle neue Namen für die Ausgaben. Setze `FLEURS_MANIFEST_SHA256` und `SCALE_MANIFEST_SHA256` auf die Manifest-Hashwerte, die du für den jeweiligen Export unabhängig in Colab aufgezeichnet hast.

Verwende für test-clean das gemeinsame Archiv und das zugehörige Prüfprotokoll. Für jeden nicht ausgeschlossenen Kandidaten muss genau ein ASR-Eintrag vorliegen, für jede der fünf Sendungen von NOAA und NASA genau ein Programmeintrag. Lege die Hörskripte im selben Verzeichnis ab. Python muss `hashlib.file_digest` und `tarfile.data_filter` unterstützen.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

Gleiche bei einem separaten Export von NOAA- oder NASA-Daten das Manifest, jede Archivdatei, Quellen, Audiodaten und Rechte mit den Ausgaben der jeweiligen Behördenskripte ab. Verwende dafür nicht das Prüfskript für test-clean. Ein intaktes Archiv allein rechtfertigt keine Freigabe der Quelle.

Prüfe die vollständigen FLEURS-Originale und die zugehörigen Nachweise mit den folgenden Befehlen.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Scheitert die CLI-Übertragung großer Teile, behalte die geprüften Teile. Rufe dieselben sechs offiziellen Dateien (Archive und TSV-Dateien) aus der Freigabeliste ab. Vergleiche Größe und SHA-Hash jeder Datei exakt mit der Cloud-Kopie und gib bei der Prüfung `--original-sources private/fleurs-originals` an. Stelle die Originale bytegenau wieder her, ohne lokal ein Ersatzkorpus aufzubereiten. Die Prüfung gleicht sämtliche Belege, vollständigen Originaldateien und Audioeinträge mit den genauen Metadaten und Diagnosen ab. Bewahre die Datensätze zu ungeklärten Quellen auf und behalte die Sperren bei. Private Originale und Cloud-Belege benötigen eine eigene Wiederherstellung, da Projekt-Snapshots sie nicht enthalten.

Prüfe den Massenexport mit den folgenden Befehlen.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

Mit `--data-only` kann `--stage check` fortfahren, wenn kein Originalarchiv angegeben ist und das Manifest keine exportierten Teile des Originals aufführt. Um die mit `--source-parts` exportierten Teile des Originals zu prüfen, lass `--original-archive` und den zugehörigen Pfad weg. Gibst du ein Archiv an, überspringt die Prüfung diese Teile. Steht `completeSourceArchivePending` in `scale-local-verification.json` auf `true`, prüfe vor der Freigabe das Originalarchiv und seinen Inhalt.

Gib für train-clean-360 bei Kandidatenauswahl, Export und lokaler Prüfung jeweils `--partition train-clean-360` an. Fixiere vor dem Export den tatsächlich verwendeten Code für Abruf, Textverarbeitung, ASR und Kandidatenauswahl sowie alle Hilfsskripte, auch für wiederaufgenommene Phasen. Wähle ein neues Ziel und prüfe jedes Teil, die rekonstruierte ZIP-Datei, alle enthaltenen Dateien und die offizielle Prüfsumme des Originals. Ein lokal abgerufenes bytegleiches offizielles Archiv dient als Herkunftsnachweis. Erfasse das Ergebnis für jedes Original. Gesperrte Clips bleiben von der abschließenden Aufbereitung und den Themengruppen ausgeschlossen.

Gib erst nach Abruf und Prüfung der Ergebnisse ausschließlich die für diese Aufgabe reservierte Laufzeitumgebung frei, sobald sie untätig ist. Dokumentiere den tatsächlichen Auftragsstatus und die Freigabe der Umgebung. Veröffentliche zugelassene Quellen nur nach dem genehmigten Verfahren zur Paketerstellung und Veröffentlichung.

## Downloads fortsetzen und Herkunft von FLORES weiter prüfen {#download-recovery-and-flores-provenance-continuation}

Bewahre Teildateien mit falschem Hash und vorhandene Originale auf. Gleiche die Hashes des Steuerskripts und des Dekoders mit dem Ausführungsmanifest ab.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` ruft das offizielle FLORES-Originalarchiv und die Rechteunterlagen aus dem festgelegten Commit ab, prüft alle tar-Einträge und bewahrt das Archiv auf. Prüfe vor `--stage map` die Kopfzeile der Metadaten. Dieser Schritt verknüpft Zeilen anhand des exakten Werts von `rawTranscription` und behält Zeilen ohne eindeutige Zuordnung.

## Originalbücher und Übertragung prüfen {#original-book-and-transfer-checks}

Führe vor der Fortsetzung einer unterbrochenen Buchaufbereitung `python3 -E scripts/listening-original-text-colab.py --self-test` aus. Fehlgeschlagene Quellen bleiben gesperrt. Verwende für die Wiederaufnahme eines Downloads eine geprüfte Prüfsumme und für die lokale Prüfung des Massenexports den unabhängig erfassten SHA-Hash des Manifests.
