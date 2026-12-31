---
title: "Baumtyp, Theorie und Parser auswählen"
description: "Wähle einen theoretischen Rahmen und ein lokales Modell, starte die Analyse erneut und prüfe am aktuellen Baum, welcher Parser das Ergebnis erzeugt hat."
---

1. Gib in der Syntaxansicht von [Strukturbaum](https://lingfern.com/library/trees) einen kurzen englischen Satz ein. Wähle Konstituenz, X-bar oder BPS und drücke die Eingabetaste. Vergleiche die Strukturen mit verschiedenen Voreinstellungen unter **Theorie**.
2. Öffne für ein zusätzliches Modell [Bibliothek](https://lingfern.com/library) → **Offline-Inhalte**. Klappe unter **Nachschlagewerke** den Bereich **Syntaxbaum** auf. Wähle das Modell und starte den Download. Die benötigten Pakete werden automatisch mit ausgewählt.
3. Öffne im Editor **Parser**. Lass die automatische Auswahl aktiv oder bestimme ein installiertes Modell. Mit **Integrierte Regeln** überspringst du die Modelle.
4. Wähle bei einem automatisch erzeugten und noch unbearbeiteten Baum **Erneut analysieren** und prüfe **Aktueller Baum**. Bis zur erneuten Analyse bleibt der bisherige Baum erhalten.

## Automatische Auswahl und Ausweichregeln {#check}

Für englische Konstituentenbäume wählt der Editor vor der Analyse den ersten einsatzbereiten Parser in der Reihenfolge AJ-BERT, Stanza, Charniak. Scheitert AJ-BERT nach dem Start, überspringt der Editor bei diesem Versuch Stanza und versucht es mit Charniak, sofern installiert. Bei Dependenzen hat Stanza Vorrang vor UDPipe. CCG nutzt Hol-CCG. Bei fehlenden Ressourcen oder einer fehlgeschlagenen Prüfung kann der Editor auf die integrierten Regeln zurückgreifen.

Die benötigten Dateien und Abhängigkeiten stehen im [Vergleich der englischen Parser](doc:tree-engines).

> [!TIP]
> AJ-BERT und beide Stanza-Pakete brauchen UDPipe. Die Wahl wird lokal je Profil und Baumtyp gespeichert. Sichere manuelle Änderungen vor einem Vergleich separat.
