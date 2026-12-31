---
title: "Quellen und Auswahl ergänzender Lesetexte"
description: "Suche Textvorschläge nach Institution und prüfe die Nutzungsbedingungen, die thematische Einordnung und die Voraussetzungen für Lesepakete."
---

[Leseindex](../../../content/corpus/additional.json) · [Themenübersicht](../../../content/corpus/additional-topics.json) · [Wasserkreislauf](../../../content/corpus/usgs-water-cycle.json) · [Quellenprüfung der Zeitschriftenartikel](../../../content/corpus/reading-expansion-source-review.json)

## Quellen von Behörden {#agency-sources}

Führe `node scripts/additional-corpus.mjs --test` für lokale Prüfungen ohne Datenerhebung aus. Ist das gespeicherte Archiv verfügbar, führe `node scripts/additional-corpus.mjs` im Stammverzeichnis des Projekts aus, um die Datensätze von NASA, NOAA und USGS neu zu erstellen. Fehlende Eingabedaten von NASA und NOAA werden von freigegebenen offiziellen Websites abgerufen. Für die USGS-Datensätze allein verwende `node scripts/additional-corpus.mjs --usgs`.

Nimm weder Zitate noch unvollständige Passagen, die auf Diagramme angewiesen sind, in die Materialsammlung auf. Stelle Auszüge und automatisch erzeugte Aufgaben nicht als offizielle Veröffentlichungen einer Behörde dar.

Prüfe die archivierten Kopien in `raw/` anhand der [Herkunftsnachweise](../../../content/corpus/additional/provenance.json) und der Bedingungen in `policies/`. Die verlinkten Seiten können sich ändern. Lass Navigation, Medien Dritter und Markenzeichen bei der Auswahl der Auszüge weg.

Die NASA erlaubt die Wiederverwendung für sachliche oder redaktionelle Zwecke mit Quellenangabe. Dabei darf kein Eindruck einer Unterstützung durch die NASA entstehen. Beachte die offiziellen Richtlinien der NASA und ihre gesonderten Einschränkungen für Medien Dritter, Kennzeichen und die Quellenangabe bei KI-generierten Inhalten. Die NOAA erlaubt, soweit nicht anders angegeben, das Kopieren und Weitergeben ihrer öffentlichen Informationen mit Quellenangabe. Vermeide irreführende Angaben zur Urheberschaft oder Unterstützung durch staatliche Stellen. Die Inhalte beider Quellen erhalten weder die Lizenz für Lingfern-Inhalte noch eine CC0-Freigabe. Ihre staatliche Herkunft bedeutet keine pauschale weltweite Gemeinfreiheit. Hier werden keine Bilder, Aufnahmen, Diagramme, Videos oder Marken Dritter verbreitet.

Prüfe die aufgenommenen Absätze, Ausschlüsse, Quellenangaben und Hashwerte anhand der archivierten Quellenprüfung. Untersuche die einzelnen Übungen mithilfe des Korpusschemas und der Generatorprüfungen. Bewerte die Zulassung einer Quelle unabhängig von den Lernniveaus, der Wiedergabe mit installierten Ressourcen und der Prüfung der Bereitstellung.
