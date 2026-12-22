---
title: "Theorie und lokalen Parser wählen"
description: "Unterscheide die theoretischen Annahmen für den Baum von dem Werkzeug, das den Satz analysiert."
---

1. Gib in der Syntaxansicht von [Strukturbaum](https://lingfern.com/library/trees) einen kurzen englischen Satz ein. Wähle einen Baumtyp und vergleiche die Strukturen mit verschiedenen Voreinstellungen unter **Theorie**.
2. Öffne für ein zusätzliches Modell [Bibliothek](https://lingfern.com/library) → **Offline-Inhalte**. Klappe unter **Nachschlagewerke** den Bereich **Syntaxbaum** auf. Wähle das Modell und starte den Download. Die benötigten Pakete werden automatisch mit ausgewählt.
3. Öffne im Editor **Parser**. Lass die automatische Auswahl aktiv oder bestimme ein installiertes Modell. Mit **Integrierte Regeln** überspringst du die Modelle.
4. Wähle bei einem automatisch erzeugten und noch unbearbeiteten Baum **Erneut analysieren** und prüfe **Aktueller Baum**. Bis zur erneuten Analyse bleibt der bisherige Baum erhalten.

## Warum kam ein anderer Parser zum Einsatz? {#check}

Auf geeigneten Computern versucht die automatische Auswahl für englische Konstituenten zunächst AJ-BERT, dann Stanza und Charniak, sofern verfügbar. Für Dependenzen folgen Stanza und UDPipe. CCG nutzt Hol-CCG. Bei knappen Ressourcen oder fehlgeschlagener Prüfung können Regeln einspringen.

> [!TIP]
> AJ-BERT und beide Stanza-Pakete brauchen UDPipe. Die Wahl wird lokal je Profil und Baumtyp gespeichert. Sichere manuelle Änderungen vor einem Vergleich separat.
