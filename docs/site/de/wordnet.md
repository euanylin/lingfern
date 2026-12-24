---
title: "Wörterbuchdaten aus Open English WordNet"
description: "Verfolge, wie Definitionen und Beispiele der Ausgabe 2025 für die Offline-Suche aufbereitet werden und welche Quellenangaben erforderlich sind."
---

Quelle: <https://en-word.net/downloads> — `2025-edition`, `english-wordnet-2025-json.zip`.
Originaler Archiv-SHA-256: `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`.

Dies ist eine Anpassung für Lingfern: Wörter sind gruppiert nach normalisierter Hauptwörter und erster Buchstabe; Sinn-IDs, Definitionen und erste einfache Beispiele werden beibehalten; Beispiele in Anführungszeichen werden ausgelassen. Lexikalische Beziehungen werden weggelassen. Weitere Zahlen finden Sie in `manifest.json`. Der Dictionary-Text ist unter der Lizenz CC BY 4.0; lesen Sie `LICENSE.md` und das ererbte `WNDB_License.txt`, bevor Sie ihn wiederverwenden. Attribution: [Open English WordNet](https://en-word.net/), [Princeton WordNet](https://wordnet.princeton.edu/) und [Lingfern](https://lingfern.com/). Kursbezogene einfache Definitionen in `content/dictionary-course.json` sind Entwürfe der Lingfern-Entwicklung, separat verfasst und gehören nicht zum OEWN.

Diese Dateien werden von der Lingfern-Quelle bereitgestellt. `headwords.json` ist ein dedupliziertes Suchvorschlagsindex, das aus OEWN-Wörtern, abfragbaren Formen und Lingfern-Kursbegriffen generiert wurde; darin sind keine Definitionen enthalten. Das überprüfte Offline-Wörterbuch- Paket enthält diesen Index, die Wörterbucheinheiten und die Formdatei, sodass Suchvorgänge und Vorschläge ohne einen laufenden Wörterbuchdienst funktionieren.
