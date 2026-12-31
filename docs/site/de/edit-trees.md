---
title: "Baumdiagramme bearbeiten, speichern und exportieren"
description: "Verschiebe Knoten und sichere eine bearbeitbare JSON-Kopie. Exportiere das Diagramm als SVG, PNG oder PDF oder füge LaTeX-Code in eine Arbeit ein."
---

1. Öffne in [Strukturbaum](https://lingfern.com/library/trees) einen Baum und bewahre die ursprüngliche Analyse auf. Ein Doppelklick ändert die Beschriftung. Zum Hinzufügen oder Löschen öffnest du das Knotenmenü per Rechtsklick, langem Drücken oder `Shift+F10`.
2. Wenn **Bewegung** verfügbar ist, aktiviere den Modus. Ziehe die Konstituente auf den neuen Elternknoten und beende den Modus mit `Esc`. Prüfe Position und Wortfolge. Bei Bedarf hilft **Rückgängig**.
3. Wähle **Speichern** und gib dem Baum einen eindeutigen Namen. Öffne oben in der [Bibliothek](https://lingfern.com/library) den **Verlauf**. Wenn Geräte unter demselben Namen unterschiedliche Bäume gespeichert haben, öffne **Gleichnamige Bäume von anderen Geräten** und lade die gewünschten Kopien als JSON herunter.
4. Wähle **Exportieren**. Nimm JSON zum Weiterbearbeiten, SVG, PNG oder PDF für Folien und LaTeX für einen Aufsatz. Ist der vorgeschlagene Dateiname zu lang, kürzt Lingfern ihn automatisch und ergänzt eine kurze Kennung. Du kannst den Namen vor dem Speichern ändern. Der Baum bleibt unverändert.

Klicke unter **Exportieren** auf die Endung neben dem Dateinamen und wähle **LaTeX**.

- **Baum in eine Arbeit einfügen** — Wähle **Präambel kopieren** und füge den Inhalt vor `\begin{document}` ein. Wähle dann **Baumcode kopieren** und füge den Code an der gewünschten Stelle im Text ein.
- **Baum separat kompilieren** — Wähle **Ganzes Dokument kopieren** und füge den Inhalt in eine leere `.tex`-Datei ein. Mit **Herunterladen** erhältst du denselben Quelltext. Kompiliere die Datei mit XeLaTeX.

## Bewegungen und Abhängigkeiten prüfen {#check}

Aktiviere im Konstituentenbaum unter **Stil** die Option **Bewegungspfeile**, um Spur und Ziel zu prüfen. Die Option erscheint nur, wenn die aktuelle Ansicht eine Bewegungsbeziehung oder eine Verbindung zwischen Blättern darstellen kann. Beim Verschieben im Dependenzbaum ändert sich der Kopf, die Wortfolge bleibt gleich.

Beachte dabei [die Bearbeitungsregeln der einzelnen Baumtypen](doc:structure-tree).

> [!TIP]
> Ein unbenannter Entwurf bleibt nur auf diesem Gerät. Benenne ihn oder exportiere und prüfe die JSON-Datei vor dem Gerätewechsel. Ein Bild enthält nicht alle Bearbeitungsdaten.
