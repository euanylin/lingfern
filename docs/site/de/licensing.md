---
title: "Lizenzen für Quellcode, Dokumentation und Lernmaterial"
description: "Ordne eigenen Inhalten und externen Ressourcen die geltenden Bedingungen zu. Prüfe die nötigen Angaben bei der Weiterverwendung von Modellen, Texten, Bildern und Ton."
---

Der Quellcode, die Dokumentation, die Lernmaterialien und die Kunstwerke von Lingfern teilen nicht einen gemeinsamen Lizenzvertrag. Die folgenden Bestimmungen gelten nur für Rechte, die von den entsprechenden Lingfern-Beitragenden kontrolliert werden. Die Existenz einer Datei in diesem Repository stellt keine Eigentumsrechte dar und überschreitet keine spezifischere Hinweise.

## Geltungsbereich der einzelnen Lizenzen {#what-each-licence-covers}

| Material | Begriffe |
|---|---|
| Software von Lingfern, einschließlich Programmlogik, Build- und Vorbereitungswerkzeuge, Tests, Styles und funktionaler Konfiguration | [Apache-Lizenz 2.0](../../../LICENSE). Die entsprechenden Urheberrechte, Lizenz- und Attributionshinweise werden beibehalten. Einbezogene Drittanbieter-Code behält seine eigenen Bedingungen. |
| Dokumentation und ursprünglicher, nicht-code-basierter Texte von Lingfern, einschließlich ursprünglicher Benutzeroberfläche, instruktiver und erklärnder Texte | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Benennen Sie die Mitwirkenden und das Projekt, verweisen Sie auf die Lizenz und weisen Sie Änderungen hin. Das Softwareprodukt mit einer Zeichenkette ist separat lizenziert als Code. |
| Drittanbieter-Code, Wörterbücher, Passagen, Zitate, Aufnahmen, Transkripte, Schriften, Modelle und Ausgaben, die durch getrennte Bedingungen geregelt sind | Die zutreffenden pro-Quelle- oder pro-Komponente-Bedingungen. Die Lizenz von Lingfern ersetzen diese nicht und entfernen bestehende Beschränkungen. Material im öffentlichen Bereich erhält hier keine neuen Beschränkungen. |
| Lingfern-Name, Symbol und abgeleitete Markensymbole | Die separate [Markenrichtlinie](../../../BRAND.md). Diese Kunstwerke erhalten keine allgemeine Genehmigung nach Apache oder CC BY. |

Übertragungen von Drittanbietern und zitierten Texte gehören nicht automatisch zum Lingfern-Content. Bestehende Quellen-, Beitrag-, Ausgabe- und territoriale Beschränkungen bleiben bestehen. Ein enthaltenes Vorbereitungsdokument stellt allein nicht dar, dass eine Quelle für die Verteilung oder Nutzung in einem Unterricht genehmigt ist.

## Namensnennung {#attribution}

Projekt: **Lingfern**  
Autoren: **Lingfern-Beiträge**  
Projektlink: **https://lingfern.com**  
Quellrepository: **https://github.com/euanylin/lingfern**

Nutzen Sie den Projektlink für die Attribution. Weitere Informationen zu den Dienstgrenzen finden Sie im [Leitfaden zu Daten und Datenschutz](../../../README.md#readme-privacy).

Für Apache-licensierte Software werden die von der Lizenz vorgeschriebenen Hinweise sowie die bereitgestellten [NOTICE](../../../NOTICE) beibehalten. NOTICE enthält den Namen von Lingfern und den Projektlink als informelle Attributionsangabe. Es erfordert kein Badge, Werbung oder vorherige Genehmigung und verleiht keine kommerzielle Nutzungseinschränkung oder andere Lizenzbedingungen.

Für Dokumentation und ursprünglichen, nicht-code-basierten Inhalt, der unter CC BY lizenziert ist, gilt ein praktischer Credit:

> Basierend auf Lingfern von den Lingfern-Beitragenden — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Änderungen: beschreibe deine Änderungen.

Die Attribution muss dem jeweiligen Medium entsprechend der tatsächlichen Lizenz angepasst werden. Dieser Text ist keine Pflichtformulierung oder eine Genehmigung. Er darf keine Anerkennung an Dritte ersetzen.

Die Urheberrechtsangabe „2026 Lingfern-Beiträge“ weist auf beitragsbasierte Leistungen im Rahmen des Projekts hin. Sie beansprucht keine Eigentumsrechte an Drittanbietungen und identifiziert keine separate rechtliche Einheit.

## Material von Dritten {#third-party-material}

Behalten Sie die ursprünglichen Credits, Lizenzdateien und Quellenspezifischen Hinweise bei jeder verteilten Material. Beginnen Sie mit den [Inhalts- und Laufzeitabhängigkeitsmitteilungen](../../../public/THIRD_PARTY_NOTICES.md) und den [Entwicklungsumgebungshinweisen](../../../Dependency_Notices.md), dann prüfen Sie die Hinweise neben dem jeweiligen Text, Wörterbuch oder Aufnahme.

Das [Kreditkatalog-Datei](../../../content/about-credits.json) enthält direkte Abhängigkeiten, eingebundene Komponenten, ihre Funktionen, Quellsysteme und Lizenzidentifikatoren. Es dient der „Überblicksseite“ und den generierten Komponentenmitteilungen. Die [Parser-Paket-Informationen](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) verbinden die Quellen und erhaltenen Hinweise für Engine, Modelle und Laufzeiten.

Die [indirekte Paketliste](../../../content/about-packages.json) enthält Pakete, die in den Anwendungs- und Worker-Builds enthalten sind. Ein Paket kann unter seinem Namen mehrere Einträge haben, wenn verschiedene gebundene Kopien getrennte Hinweise enthalten. Die [Installationshinweise zu Abhängigkeiten](../../../public/THIRD_PARTY_NOTICES.md) speichern auch die Einträge für Pakete, die im laufenden Code nicht berücksichtigt wurden.

| Komponente | Quellen- und Anpassungsprotokolle |
| --- | --- |
| Layout- und Editor-Steuerung in Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) und [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| DOT-Rendern | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) enthält die Komponenten Graphviz, Expat, zlib und Emscripten. |
| Optionale englische Parser | [Stanza-Konstituierung](../../../public/resources/tree-stanza-v1/README.md), [Stanza-Abhängigkeit](../../../public/resources/tree-dependency-v1/README.md) und [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Beide Stanza-Pakete beziehen sich auf separate Begriffe für ihre Wortvektoren. |
| Integrierte Wörterbildungsdictionaries | [Englisch](../../../public/licenses/english-morphology/README.md), [Französisch](../../../public/licenses/french-morphology/README.md), [Italienisch, Spanisch und Portugiesisch](../../../public/licenses/romance-morphology/README.md), [Deutsch, Russisch, Polnisch, Ungarisch und Finnisch](../../../public/licenses/paradigm-morphology/README.md), [Malaiisch und Indonesisch](../../../public/licenses/malindo-morphology/README.md), [Türkisch](../../../public/licenses/turkish-morphology/README.md) und [die anderen 13 Sprachen](../../../public/licenses/multilingual-morphology/README.md). |
| JSON-Schema-Validierung im Browser | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), integriert im MCP SDK. |

Der optionale [AJ-BERT-Pack](../../../public/resources/tree-aj-bert-v1/README.md) enthält die [BSD-2-Clause-Nachricht](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), die [Apache-2.0-Bedingungen für BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) sowie eine [Beschreibung der Umwandlung](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Es verwendet die separat installierten [UDPipe-Dateien und das Modell](../../../public/resources/tree-parser-v1/README.md) und kann auf [Charniak](../../../public/resources/tree-constituency-v1/README.md) zurückgreifen. Jeder Komponente werden ihre jeweiligen Bedingungen beizubehalten. Vor kommerzieller Verteilung werden die tatsächliche Verteilung und die Herkunft der Trainingsdaten separat überprüft. Diese Hinweise gewähren keinen Zugriff auf die Penn Treebank-Daten.

Der Strukturbaum-Editor verwendet das kleine Modell aus [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) zur Spracherkennung auf dem Gerät. Die [Apache-2.0-Lizenz](../../../public/licenses/eld@2.1.1/LICENSE) ist mit der Anwendung verbunden. PDF-Exporte können den Schriftarten Fern Tree Bold enthalten, eine umgenannte Unteransicht von [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Siehe die [Schriftart-Copyright und Lizenz](../../../public/licenses/fern-tree/LICENSE).

Der LaTeX-Export von Bäumen verwendet umbenannte Teilsätze von Noto Sans, Noto Sans CJK SC und Plangothic. [Urheberrechte und SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

Der [originale Java tidy-tree-Algorithmus](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) deklariert in der Quellkopfzeile, dass der Code im Public Domain steht. Der [JavaScript-Port, der von Lingfern verwendet wird](https://github.com/stetrevor/non-layered-tidy-tree-layout) deklariert MIT, und der [originale MIT-Hinweis](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) wird beibehalten.

<a id="pending-provenance-checks"></a>

### Herkunft der Regeln zur Bestimmung des Phrasenkopfs {#phrase-head-rule-provenance}

Lingfern verwendet erster Partie-Phrase-Head-Heuristiken basierend auf grammatischen Kategorien und konstituierenden Positionen. Die Label-Vokabel der Penn Treebank II geben die Markierungsregeln vor. [Umsetzung des Phrase-Head-Verfahrens](../../../src/shared/tree-forms.ts) · [Leitlinien der Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Private Lerndaten, Zugangsdaten und private Beweise sind nicht im Rahmen dieser Bestimmungen für die Veröffentlichung lizenziert. Die öffentliche Quelle enthält keine Genehmigung zum Zugriff auf die Lernprotokolle eines Benutzers oder auf verbundene Dienste.

## Lizenztexte {#licence-texts}

Die Standardtexte werden unverändert in [LICENSE](../../../LICENSE) und [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt) gespeichert. Ihre Bedingungen sowie die zugehörigen spezifischen Hinweise sind bindend. Keine weiteren Projektbedingungen überschreiten sie.
