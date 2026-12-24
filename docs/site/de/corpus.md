---
title: "Auswahl und Prüfung der Lese- und Hörkorpora"
description: "Verfolge Texte und Aufnahmen bis zur Quelle und prüfe die Aufnahmekriterien und die Belege, auf deren Grundlage das Gerät Übungen erzeugt."
---

[Vorbereitungsentscheidungen](../../../content/corpus/runtime-audit.json) · [Lehrziele](../../../docs/teaching-coverage-matrix.md) · [Installierbare Pakete](../../../public/resources/catalogue.json)

Zähle Artikel, Exkurse, Aufnahmen, Ziele und ZIP-Dateien separat. Im Katalog enthält `sources.packs` Pakete zu Themen für Lesen und Hören. `offline.groups` beschreibt die Dateien in jeder Offline-Quelle, und `downloads.packs` listet die Quellen auf, die eine ZIP-Datei enthalten. Für die Installationspfade und die Wiederherstellung eines Batches siehe [Installation eines ZIP-Dateis](../../../community-content.md#installing-a-zip).

## Prüfumfang {#review-scope}

Entscheidungen zur Rechtslage bei der Sammlung gelten für unveränderte Inhalte. Neue oder geänderte Quellen, Ausgaben, Begriffe und widersprechende Hinweise erfordern eine Prüfung. Ungeklärte Rechtslage oder Kontext wird auf Eis gelegt. Die Prüfung, der Umfang, die Hash-Werte und Ausnahmen werden dokumentiert. Eine AI-geleitete Prüfung wird akzeptiert. Audition ist optional. Ein ASR-Vertrag allein stellt neither eine Quellensynchronisierung noch eine didaktische Eignung her. Für Anfängerrede benötigen synthetisierte Aufnahmen separate Rechte, Beschriftung und Herkunftsangabe.

Die Bulk-Acquisition verwendet einen eigenen Colab-CLI-Runtime mit explizit erlaubnisgegebenen öffentlichen Daten und Code. Keine Mountung von Drive, Credentials oder privaten Eingaben. Die Hardware-Auswahl hängt von gemessener Durchsatzleistung und Kosten ab. Ergebnisse werden abgerufen und überprüft, bevor die Runtime freigegeben wird. Neue zulässige Exkrepte aus Quellen außer Wikiquote müssen in der Akquisitionsmenge mehr sein als zulässige Exkrepte aus Wikiquote. English Wikiquote ist die einzige tägliche Zitierquelle. Exklusionen für Bibel und stark religiöse Inhalte werden beibehalten.

## Wiederherstellung und Herkunftsnachweis {#recovery-and-provenance}

Backup `private/corpus/spoken/` separat, wenn die Arbeitsumgebung verschoben wird. Halten Sie den wiedergabefähigen Index, Aufnahmen, rohen HTML-Code und die Credits zusammen. [Aquisitionsbericht](../../../content/corpus/spoken-report.json)

Führen Sie einen [Prozessor](../../../scripts/spoken-process.mjs) zu einer Zeit aus. Wiederherstellen Sie unterbrochene Arbeit anhand der Checkpoints. [Wiederherstellungstests](../../../tests/spoken-process-batch.test.mjs)

## Quellenangaben {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (bestätigte vollständige Versionsantwort)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Individuelle Aufnahme-Lizenzen bleiben unverändert. Textrechte und Attributionsvorgaben sind von den Audiorechten getrennt; CC BY-SA-Inhalte behalten ihre Share-Alike-Bedingungen. Ein allgemeiner Projekt-Lizenzvertrag darf diese Bedingungen nicht ersetzen.

## Optionale Diagnose und Aktualisierung {#optional-diagnostics-and-refresh}

Für eine begrenzte Diagnose führen Sie `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` mit dem installierten mlx-audio-notes-Transkriptor und dem abgespeicherten Modell aus. Vergleichen Sie die verfügbaren Paare mit der tatsächlichen auditierten Anzahl im [Auditbericht](../../../content/corpus/spoken-audit-report.json). Python und die Modellgewichte gehören zur Vorbereitungsumgebung.

Metadaten nur für den angeforderten Umfang aktualisieren, nach Prüfung der aktiven Collector. Original-Bytes, Revisions- und Exklusionsstatus erhalten. Ältere CC BY/CC BY-SA-Aufnahmen behalten ihre eigenen Angaben zur Quellenangabe und Share-Alike-Vorgabe; aktualisierte Verzeichnismetadaten dürfen abgelehnte Aufnahmen nicht aufnehmen.

Nutzen Sie den [Lesen- und Wikiquote-Workflow](../../../scripts/wikiquote-colab-cli.md) und den [Hören-Workflow](../../../scripts/listening-colab.md) zur Cloud-Vorbereitung. Weitere Informationen zu lokalen Paketen finden Sie im [Themenpaket-Workflow](../../../community-content.md) und zu der Publikationsschaltung im [Release Runbook](../../../docs/release-runbook.md).
