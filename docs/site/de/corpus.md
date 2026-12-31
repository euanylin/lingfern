---
title: "Auswahl und Prüfung der Lese- und Hörkorpora"
description: "Verfolge Texte und Aufnahmen bis zur Quelle und prüfe die Aufnahmekriterien und die Belege, auf deren Grundlage das Gerät Übungen erzeugt."
---

[Vorbereitungsentscheidungen](../../../content/corpus/runtime-audit.json) · [Lehrziele](../../../docs/teaching-coverage-matrix.md) · [Installierbare Pakete](../../../public/resources/catalogue.json)

Zähle Artikel, Auszüge, Aufnahmen, Lernziele und ZIP-Dateien getrennt. Im Katalog führt `sources.packs` die Themenpakete zum Lesen und Hören auf. `offline.groups` nennt die Dateien der einzelnen Offline-Ressourcen und `downloads.packs` die Ressourcen mit ZIP-Download. Die Installationswege und das Fortsetzen eines Stapels sind unter [ZIP-Datei installieren](../../../community-content.md#installing-a-zip) beschrieben.

## Prüfumfang {#review-scope}

Für unverändertes Material gelten die bei der Erfassung des Materials getroffenen Entscheidungen zu den Nutzungsrechten. Prüfe neue oder geänderte Quellen, Ausgaben und Bedingungen sowie widersprüchliche Nachweise. Bei ungeklärten Rechten oder fehlendem Kontext bleibt das Material gesperrt. Halte die prüfende Person, den Umfang, die Prüfsummen und die Ausschlüsse fest. KI-Unterstützung ist zulässig, das Anhören optional. Eine Übereinstimmung mit der automatischen Spracherkennung allein belegt weder die Übereinstimmung mit der Quelle noch die Eignung für den Unterricht. Für synthetische Aufnahmen auf Anfängerniveau sind gesonderte Nutzungsrechte an der Ausgabe, eine Kennzeichnung und ein Herkunftsnachweis erforderlich.

Verwende für größere Sammlungen eine selbst verwaltete Colab-CLI-Laufzeit. Lass nur ausdrücklich freigegebene öffentliche Daten und Programme zu. Binde Drive nicht ein und übergib keine Zugangsdaten oder privaten Inhalte. Wähle die Hardware nach gemessenem Durchsatz und Kosten. Lade die Ergebnisse herunter und prüfe sie, bevor du die Laufzeit freigibst. In jedem Durchgang muss die Zahl der neuen geeigneten Auszüge aus anderen Quellen die der geeigneten Wikiquote-Auszüge übersteigen. Tageszitate stammen ausschließlich aus der englischen Wikiquote. Bibelstellen und stark religiös geprägte Texte bleiben ausgeschlossen.

## Wiederherstellung und Herkunftsnachweis {#recovery-and-provenance}

Sichere `private/corpus/spoken/` beim Umzug des Arbeitsbereichs separat. Bewahre den Index zum Fortsetzen der Arbeit, die Aufnahmen, die ursprünglichen HTML-Dateien und die Urheberangaben zusammen auf. [Erfassungsbericht](../../../content/corpus/spoken-report.json)

Führe jeweils nur eine Instanz des [Verarbeitungsskripts](../../../scripts/spoken-process.mjs) aus. Unterbrochene Aufgaben lassen sich am letzten Prüfpunkt fortsetzen. [Wiederherstellungstest](../../../tests/spoken-process-batch.test.mjs)

## Quellenangaben {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html> (bestätigte vollständige Versionsantwort)
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

Für jede Aufnahme gilt ihre eigene Lizenz. Prüfe die Textrechte und die Vorgaben zur Namensnennung getrennt von den Audiorechten. Für Inhalte unter CC BY-SA gilt weiterhin die Weitergabe unter gleichen Bedingungen. Die Projektlizenz kann diese Vorgaben nicht ersetzen.

## Optionale Diagnose und Aktualisierung {#optional-diagnostics-and-refresh}

Für eine Stichprobe führe `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` mit dem installierten Transkriptionswerkzeug von mlx-audio-notes und dem lokal gespeicherten Modell aus. Vergleiche im [Prüfbericht](../../../content/corpus/spoken-audit-report.json) die Zahl der verfügbaren Paare mit der Zahl der tatsächlich geprüften Paare. Python und die Modellgewichte werden nur in der Vorbereitungsumgebung benötigt.

Prüfe zunächst, welche Erfassungsaufträge laufen. Aktualisiere nur die angeforderten Metadaten. Behalte Originaldateien, Revisionsangaben und Ausschlüsse bei. Für ältere Aufnahmen unter CC BY und CC BY-SA gelten weiterhin die jeweiligen Vorgaben zur Namensnennung und gegebenenfalls zur Weitergabe unter gleichen Bedingungen. Ein aktualisierter Katalog darf abgelehnte Aufnahmen nicht wieder aufnehmen.

Für die Arbeit in der Cloud gibt es Anleitungen für [Lesetexte und Wikiquote](../../../scripts/wikiquote-colab-cli.md) sowie für [Hörtexte](../../../scripts/listening-colab.md). Lokale Pakete sind unter [Themenpakete](../../../community-content.md) beschrieben. Die Prüfungen vor der Veröffentlichung stehen im [Leitfaden zur Veröffentlichung](../../../docs/release-runbook.md).
