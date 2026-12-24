---
title: "Quellen und Auswahl ergänzender Lesetexte"
description: "Suche Textvorschläge nach Institution und prüfe die Nutzungsbedingungen, die thematische Einordnung und die Voraussetzungen für Lesepakete."
---

[Leseprojektindex](../../../content/corpus/additional.json) · [Themenkarte](../../../content/corpus/additional-topics.json) · [Wasserzyklus](../../../content/corpus/usgs-water-cycle.json) · [Journalreview](../../../content/corpus/reading-expansion-source-review.json)

## Quellen von Behörden {#agency-sources}

Führen Sie `node scripts/additional-corpus.mjs --test` aus, um lokale Prüfungen ohne Sammlung durchzuführen. Mit der erhaltenen Archive wird `node scripts/additional-corpus.mjs` die NASA-, NOAA- und USGS-Daten aus dem Projektroot neu aufgebaut. Fehlende NASA- und NOAA-Eingaben werden von genehmigten offiziellen Webseiten abgerufen. Für USGS allein verwenden Sie `node scripts/additional-corpus.mjs --usgs`.

Die Zitate und unvollständigen Diagramm-abhängigen Passagen sollen aus der Bank ausgeschlossen werden. Exakte Ausschnitte oder generierte Aufgaben dürfen nicht als offizielle Veröffentlichungen einer Behörde dargestellt werden.

Prüfe die archivierten Kopien in `raw/` gegenüber [provenance](../../../content/corpus/additional/provenance.json) und den Inhalten in `policies/`. Live-URLs können sich ändern. Exkludiere Navigation, Drittmedien und Markierungen aus den Extrahierten Inhalten.

NASA erlaubt sachliche/redaktionelle Wiederverwendung mit Angabe der Quelle und ohne implizite Zustimmung; behalte die offizielle NASA-Politik sowie ihre getrennten Beschränkungen für medienexterne Parteien, Identifikatoren und die Attributionsregeln für AI-Output. NOAA erlaubt die Kopie und Verteilung seiner öffentlichen Informationen, sofern nicht anders angegeben, wobei eine Benutzung und Namensnennung erforderlich ist und keine irreführende staatliche Attribution oder Zustimmung erfolgen darf. Keine der Quellen wird als Lingfern-Inhalt, CC0 oder als allgemeiner weltweiter staatlicher öffentlicher Domänen-Aussage erlaubt. Keine dritten Parteien Bilder, Aufnahmen, Diagramme, Videos oder Markierungen werden hier verteilt.

Verwenden Sie die Retention-Quellprüfung, um eingegebene Absätze, Ausnahmen, Credits und Hash-Werte zu überprüfen. Nutzen Sie das Korpus-Schema und die Generator-Prüfungen, um Praxisbeispiele zu analysieren. Interpretieren Sie die Quellenzulassung getrennt von den Lernniveaus, der installierten Wiedergabe und der Bereitstellungsvalidierung.
