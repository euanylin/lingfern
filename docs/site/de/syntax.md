---
title: "Englische Syntaxbäume zeichnen und analysieren"
description: "Untersuche „The birds sing.“ im Konstituentenbaum und im Dependenzbaum. Bestimme Nominal- und Verbalphrase sowie die Beziehung zwischen Subjekt und Verb."
---

1. Öffne [Strukturbaum](https://lingfern.com/library/trees). Zeigt der Titel **Morphologiebaum**, wechsle darüber zu **Syntaxbaum**. Wähle einen Konstituentenbaum.
2. Gib `The birds sing.` ein und drücke `Enter`. Einen Zeilenumbruch fügst du mit `Umschalt+Enter` ein.
3. Lies die Wörter am unteren Rand und prüfe Reihenfolge und Schlusspunkt. Folge den Ästen nach oben. `The birds` bildet eine Nominalphrase, `sing` steht in einer Verbalphrase.
4. Öffne **Parser** und sieh unter **Aktueller Baum** nach, welcher Parser aktiv war. Mit **Speichern** gibst du dem Ergebnis einen Namen und bewahrst es auf.

![Konstituentenbaum für The birds sing. mit The und birds am selben Ast](/docs-media/de/syntax.webp)

## Konstituenten und Abhängigkeiten {#check}

Die Zweige von `The` und `birds` treffen sich am Knoten `NP`. Diese Nominalphrase bildet das Subjekt des Satzes. Auf derselben Ebene steht `VP` für die Verbalphrase.

Wechsle zum Dependenzbaum. Die Markierung `nsubj` zeigt, dass `birds` das Subjekt von `sing` ist. An `det` erkennst du, dass `The` das Determinativ zu `birds` ist.

Beim Vergleich hilft es, [den verwendeten Parser zu ermitteln](doc:parsers). Für eine Hausarbeit kannst du [Knoten bearbeiten und LaTeX-Code exportieren](doc:edit-trees).

> [!TIP]
> Englisch lässt sich lokal analysieren. Fehlt für Sprache oder Baumtyp ein lokaler Parser, kann Enter die Eingabe an den eingerichteten Assistenten senden. Lies vorher den Hinweis im Eingabefeld.
