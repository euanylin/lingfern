---
title: "Lizenzen für Quellcode, Dokumentation und Lernmaterial"
description: "Ordne eigenen Inhalten und externen Ressourcen die geltenden Bedingungen zu. Prüfe die nötigen Angaben bei der Weiterverwendung von Modellen, Texten, Bildern und Ton."
---

Für Code, Dokumentation, Lernmaterial und Grafiken von Lingfern gelten unterschiedliche Lizenzen. Die folgenden Bestimmungen gelten nur für Rechte, über die die jeweiligen Mitwirkenden von Lingfern verfügen. Die Aufnahme einer Datei in dieses Repository belegt keine Rechte an ihr und setzt keine spezielleren Hinweise außer Kraft.

## Geltungsbereich der einzelnen Lizenzen {#what-each-licence-covers}

| Material | Nutzungsbedingungen |
|---|---|
| Von Lingfern entwickelte Software einschließlich Programmlogik, Build- und Vorbereitungswerkzeugen, Tests, Stilen und funktionaler Konfiguration | [Apache-Lizenz 2.0](../../../LICENSE). Behalte die einschlägigen Urheberrechts-, Lizenz- und Quellenhinweise bei. Für eingebundenen Code Dritter gelten dessen eigene Bedingungen. |
| Von Lingfern verfasste Dokumentation und eigene Texte außerhalb des Codes, einschließlich eigener Oberflächen-, Anleitungs- und Erklärungstexte | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Nenne die Mitwirkenden und das Projekt, verlinke die Lizenz und gib Änderungen an. Für den Programmcode, der eine Zeichenkette enthält, gilt eine eigene Lizenz. |
| Code Dritter, Wörterbücher, Textauszüge, Zitate, Aufnahmen, Transkripte, Schriftarten, Modelle und Ausgaben mit eigenen Bedingungen | Es gelten die Bedingungen der jeweiligen Quelle oder Komponente. Die Lizenzen von Lingfern ersetzen diese Bedingungen nicht und heben bestehende Einschränkungen nicht auf. Für gemeinfreie Inhalte entstehen hier keine neuen Einschränkungen. |
| Name, Zeichen und abgeleitete Markensymbole von Lingfern | Es gilt die gesonderte [Markenrichtlinie](../../../BRAND.md). Für diese Grafiken gibt es keine allgemeine Freigabe unter Apache oder CC BY. |

Übersetzungen von Werken Dritter und zitierte Texte gehören nicht automatisch Lingfern. Bestehende Einschränkungen hinsichtlich Quelle, Mitwirkenden, Ausgabe und Geltungsgebiet bleiben bestehen. Ein Eintrag zur Aufbereitung einer Quelle allein belegt keine Freigabe für die Weitergabe oder den Einsatz in einer Lektion.

## Namensnennung {#attribution}

Projekt: **Lingfern**  
Mitwirkende: **Lingfern contributors**\
Projektlink: **https://lingfern.com**  
Quellrepository: **https://github.com/euanylin/lingfern**

Gib bei der Namensnennung den Projektlink an. Die Grenzen der Dienste beschreibt der [Leitfaden zu Daten und Datenschutz](../../../README.md#readme-privacy).

Bei Software unter der Apache-Lizenz sind die vorgeschriebenen Hinweise und die mitgelieferte [NOTICE](../../../NOTICE) zu erhalten. Der Name Lingfern und der Projektlink dienen in NOTICE der Quellenangabe. NOTICE verlangt weder ein Abzeichen noch Werbung oder eine vorherige Genehmigung und enthält keine zusätzlichen Einschränkungen der kommerziellen Nutzung oder sonstigen Lizenzbedingungen.

Für die Dokumentation und eigene Texte außerhalb des Codes unter CC BY kannst du dich an diesem Beispiel orientieren.

> Basierend auf Lingfern von den Lingfern-Beitragenden — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Änderungen: beschreibe deine Änderungen.

Passe die Quellenangabe an das Medium und die geltende Lizenz an. Der Wortlaut dieses Beispiels ist frei wählbar. Das Beispiel drückt keine Unterstützung aus und ersetzt nicht die geschuldete Nennung anderer Urheber.

Der Urheberrechtshinweis „2026 Lingfern contributors“ kennzeichnet Beiträge, über deren Rechte das Projekt verfügt. Er beansprucht keine Rechte an Werken Dritter und bezeichnet keine eigene juristische Person.

## Material von Dritten {#third-party-material}

Gib die ursprünglichen Quellenangaben, Lizenzdateien und quellenspezifischen Hinweise zusammen mit dem jeweiligen Material weiter. Prüfe zunächst die [Hinweise zu Inhalten und Laufzeitabhängigkeiten](../../../public/THIRD_PARTY_NOTICES.md) und die [Hinweise zu Entwicklungsabhängigkeiten](../../../Dependency_Notices.md), dann die Hinweise zum jeweiligen Text, Wörterbuch oder zur Aufnahme.

Das [Quellenverzeichnis](../../../content/about-credits.json) führt direkte Abhängigkeiten, enthaltene Komponenten, ihre Aufgaben, die ursprünglichen Repositories und Lizenzkennungen auf. Es liefert die Angaben für die Seite „Über“ und die automatisch erstellten Komponentenhinweise. Die [Hinweise zu den Parser-Paketen](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) verlinken die Quellen und die aufbewahrten Hinweise zu Analyseprogrammen, Modellen und Laufzeitumgebungen.

Der [Index der indirekten Pakete](../../../content/about-packages.json) führt die Pakete aus den Builds der Anwendung und des Workers auf. Ein Paketname kann mehrfach vorkommen, wenn verschiedene enthaltene Kopien eigene Hinweise haben. Die [Hinweise zu installierten Abhängigkeiten](../../../public/THIRD_PARTY_NOTICES.md) erfassen auch installierte Pakete, die im ausgeführten Code fehlen.

| Komponente | Quellen- und Anpassungsprotokolle |
| --- | --- |
| Layout von Word-Dokumenten und Bedienelemente des Editors | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) und [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| DOT-Rendern | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) enthält die Komponenten Graphviz, Expat, zlib und Emscripten. |
| Optionale Parser für Englisch | [Konstituentenanalyse mit Stanza](../../../public/resources/tree-stanza-v1/README.md), [Dependenzanalyse mit Stanza](../../../public/resources/tree-dependency-v1/README.md) und [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Für die Wortvektoren beider Stanza-Pakete gelten gesonderte Nutzungsbedingungen. |
| Integrierte Wörterbücher zur Wortbildung | [Englisch](../../../public/licenses/english-morphology/README.md), [Französisch](../../../public/licenses/french-morphology/README.md), [Italienisch, Spanisch und Portugiesisch](../../../public/licenses/romance-morphology/README.md), [Deutsch, Russisch, Polnisch, Ungarisch und Finnisch](../../../public/licenses/paradigm-morphology/README.md), [Malaiisch und Indonesisch](../../../public/licenses/malindo-morphology/README.md), [Türkisch](../../../public/licenses/turkish-morphology/README.md) und [13 weitere Sprachen](../../../public/licenses/multilingual-morphology/README.md) |
| JSON-Schema-Validierung im Browser | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), integriert im MCP SDK. |

Das optionale [AJ-BERT-Paket](../../../public/resources/tree-aj-bert-v1/README.md) enthält den [BSD-2-Clause-Hinweis](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), die [Apache-2.0-Bedingungen für BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) sowie eine [Beschreibung der Umwandlung](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Es verwendet die separat installierten [UDPipe-Dateien und das Modell](../../../public/resources/tree-parser-v1/README.md) und kann auf [Charniak](../../../public/resources/tree-constituency-v1/README.md) zurückgreifen. Beachte die Bedingungen jeder Komponente. Prüfe vor einer kommerziellen Weitergabe den tatsächlichen Lieferumfang und die Herkunft der Trainingsdaten getrennt. Diese Hinweise gewähren keinen Zugriff auf die Daten der Penn Treebank.

Der Strukturbaum-Editor verwendet das Modell „extra-small“ von [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) zur Spracherkennung auf dem Gerät. Die [Apache-2.0-Lizenz](../../../public/licenses/eld@2.1.1/LICENSE) wird mit der Anwendung ausgeliefert. PDF-Exporte können Fern Tree Bold einbetten, eine umbenannte Teilmenge von [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Siehe die [Urheberrechts- und Lizenzhinweise zur Schrift](../../../public/licenses/fern-tree/LICENSE).

Der LaTeX-Export von Bäumen verwendet umbenannte Teilsätze von Noto Sans, Noto Sans CJK SC und Plangothic. [Urheberrechte und SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

Im Kopf der Quelldatei des [ursprünglichen Tidy-Tree-Algorithmus in Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) ist der Code als gemeinfrei ausgewiesen. Die [von Lingfern verwendete JavaScript-Portierung](https://github.com/stetrevor/non-layered-tidy-tree-layout) nennt die MIT-Lizenz. Der [ursprüngliche MIT-Hinweis](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) bleibt erhalten.

<a id="pending-provenance-checks"></a>

### Herkunft der Regeln zur Bestimmung des Phrasenkopfs {#phrase-head-rule-provenance}

Lingfern bestimmt den Kopf einer Phrase mit eigenen Heuristiken anhand der grammatischen Kategorien und der Position der Konstituenten. Die Richtlinien zur Klammerung in der Penn Treebank II beschreiben die verwendeten Bezeichnungen. [Implementierung der Phrasenkopfbestimmung](../../../src/shared/tree-forms.ts) · [Leitlinien der Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Diese Bedingungen gestatten keine Veröffentlichung privater Lerndaten, Zugangsdaten oder privater Nachweise. Der öffentliche Quellcode erteilt keine Berechtigung zum Zugriff auf die Lernaufzeichnungen oder verbundenen Dienste eines Nutzers.

## Lizenztexte {#licence-texts}

Die Standardtexte sind unverändert in [LICENSE](../../../LICENSE) und [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) enthalten. Maßgeblich sind ihre Bedingungen zusammen mit den jeweils geltenden spezifischen Hinweisen. Zusätzliche Projektbedingungen setzen sie nicht außer Kraft.
