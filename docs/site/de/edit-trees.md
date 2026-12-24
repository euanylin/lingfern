---
title: "Baumdiagramme bearbeiten, speichern und exportieren"
description: "Verschiebe Knoten und sichere eine bearbeitbare JSON-Kopie. Exportiere das Diagramm als SVG, PNG oder PDF oder füge LaTeX-Code in eine Arbeit ein."
---

1. Öffne in [Strukturbaum](https://lingfern.com/library/trees) einen Baum und bewahre die ursprüngliche Analyse auf. Ein Rechtsklick oder langer Druck auf einen Knoten zeigt die Befehle zum Umbenennen, Hinzufügen und Löschen.
2. Aktiviere **Bewegung**. Ziehe die Konstituente auf den neuen Elternknoten und beende den Modus mit `Esc`. Prüfe Position und Wortfolge. Bei Bedarf hilft **Rückgängig**.
3. Wähle **Speichern** und gib dem Baum einen eindeutigen Namen. Suche ihn im Verlauf oben in [Bibliothek](https://lingfern.com/library).
4. Wähle **Exportieren**. Nimm JSON zum Weiterbearbeiten, SVG, PNG oder PDF für Folien und LaTeX für einen Aufsatz. Lange Dateinamen werden beim Export gekürzt und mit einer kurzen Kennung versehen. Du kannst den Namen vor dem Speichern ändern. Der Baum bleibt unverändert.

Klicke unter **Exportieren** auf die Endung neben dem Dateinamen und wähle **LaTeX**.

- **Baum in eine Arbeit einfügen** — Wähle **Präambel kopieren** und füge den Inhalt vor `\begin{document}` ein. Wähle dann **Baumcode kopieren** und füge den Code an der gewünschten Stelle im Text ein.
- **Baum separat kompilieren** — Wähle **Ganzes Dokument kopieren** und füge den Inhalt in eine leere `.tex`-Datei ein. Mit **Herunterladen** erhältst du denselben Quelltext. Kompiliere die Datei mit XeLaTeX.

## Bewegungen und Abhängigkeiten prüfen {#check}

Aktiviere im Konstituentenbaum unter **Stil** die Option **Bewegungspfeile**, um Spur und Ziel zu prüfen. Beim Verschieben im Dependenzbaum ändert sich der Kopf, die Wortfolge bleibt gleich.

Beachte dabei [die Bearbeitungsregeln der einzelnen Baumtypen](doc:structure-tree).

> [!TIP]
> Ein unbenannter Entwurf bleibt nur auf diesem Gerät. Benenne ihn oder exportiere und prüfe die JSON-Datei vor dem Gerätewechsel. Ein Bild enthält nicht alle Bearbeitungsdaten.
