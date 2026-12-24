---
title: "Wortformen mit Flexionsparadigmen analysieren"
description: "Finde die Flexionstabellen für Deutsch, Russisch, Polnisch, Ungarisch und Finnisch und prüfe die Grenzen der Bestimmung von Wortstämmen."
---

Die angepassten Wörterbücher in `content/morphology-{de,ru,pl,hu,fi}.json`, die Zeichenzahlen in `content/morphology-paradigm-profiles.json` sowie die aus Quellen abgeleiteten Testeinträge stehen unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Der [vollständige Text](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Die Projekte und die Beiträger unten sowie die Lingfern-Beiträger zu nennen und Änderungen zu dokumentieren, die Share-Alike-Bedingungen bei Anpassungen dieser Daten zu beibehalten.

## Quellen {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern verwendet die [v1-Ausgabe](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) für die Ableitungen in Deutsch, Russisch, Polnisch, Ungarisch und Finnisch sowie für die Inflectionen in Russisch, Ungarisch und Finnisch. Die beitragsende Wiktionary-Redakteure werden genannt.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). Die [russischen und ungarischen Wortniveauprogrammierungsdatensätze](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) liefern Segmentierungsbelege und genaue Kompositpaares. Entwicklungs- und Testetiketten werden ausschließlich vom optionalen Vergleichsbefehl verwendet.
- Das [UniMorph-Projekt](https://unimorph.github.io/) und seine Mitwirkenden. [Deutsch](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) und [Ungarisch](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) danken der englischen Wiktionary. Ungarische Umwandlung durch Christo Kirov, Ryan Cotterell und Khuyagbaatar Batsuren, Validierung durch Judit Ács und Gábor Bella. Die [Russisch](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) und [Finnische](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) Versionen danken den Wikipedia-Mitwirkenden.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Urheber · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Umwandlung in das UniMorph-Format · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3. Auflage (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Die separate Wiktionary-Datei `pol` dient nur zum Vergleich.
- Die Durchführung basiert auf Avinash Bhojanapallis [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). Der ursprüngliche [MIT-Nachweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt) begleitet die Umsetzung.

## Änderungen und Grenzen {#modifications-and-limits}

Lingfern normiert die Schreibweise auf NFC und behält einzelne Wörter, typisierte Ableitungen, Feature-Bündel sowie nachgewiesene Lemma-spezifische Änderungen. Es entfernt duplizierte Einträge, ignoriert nicht unterstützte mehrwörterige und negative Paradigmen, gruppiert identische Änderungen und komprimiert jede Wörterbuchdatei separat. Die Zeichenanzahl bestimmt die Reihenfolge der möglichen Latein-Schriftzeichen-Lookups. Sie legen keine Ableitung fest. Komponiertere Vermutungen, produktive Erweiterungen und konkurrierende Lesarten werden als ungewiss markiert.

- Die deutsche Suche berücksichtigt Groß-/Kleinschreibung. Der Compiler extrahiert aus Infinitivbelegen trennbare Partikel, filtert abgebrochene Kompositionen aus und fügt moderne, unmarkierte Dativformen hinzu, zusammen mit bestehenden Formen im -e. Der Analyzer unterscheidet ein Verbindungselement von einem Kasus-Suffix und verarbeitet einen diskontinuierlichen Partizip-Marker.
- Der russische Lookup akzeptiert die fehlende Zeichen „ё“ als Fallback. Der Compiler modernisiert endgültige harte Zeichen, füllt Lücken zwischen Quellen und filtert abgebrochene Tens-Bezeichnungen, die Past-Partizipen duplizieren. Ein reflektives Postfix kann hinter einer separat nachgewiesenen endgültigen Form folgen. Gelinkte Nomen behalten ihre volle Form und die Oberflächenstämme um о oder е. In der Tabelle werden suppletive Formen separat aufgeführt.
- Polish-Tags für zweipersönliche Formen mit -sz und -cie werden auf Singular und Plural ausgerichtet. Sintetische, nicht-past-Formen von perfektiven Verben erhalten die Zukunftsschreibung. Affirmative Partizipien und Verbalnomen behalten ihre Deklination. Der Compiler entfernt ebenfalls negative Aktivpartizipien mit fehlender Endlabel-NEG.
- Die Ungarische verwendet nachgewiesene Possessivformen mit äußeren Kasusmarkierungen, einschließlich assimilierten Suffixen. Die Finnische erlaubt den Kasus vor dem Possessiv und gebundene Klickfolgen. Der Compiler filtert Beispiele, die besitzende oder abgeleitete Wörter als neue Lemmata nennen. Esse die ausgewählten finnischen Infektionsklassen auf käsi, vuosi, kieli, päivä und sade aus. Finne haben für Agent-Nomen getrennte Klassen für -aja/-äjä und -ija/-ijä.
- `scripts/morphology-supplements.mjs` enthält zusätzliche Paradigmen, typisierte Korrekturen und Relationen, die eine geringere Priorität erhalten. Diese Analysen beschreiben ausgewählte Lesarten von isolierten Wörtern. Lexikalisierte Bedeutungen, Dialekte, Namen, ungewöhnliche Kompositionen und hochproduktive Formen können eine manuelle Analyse erfordern.

## Build reproduzieren {#reproduction}

Nutzen Sie die Projekt-Node-Version und die Abhängigkeiten sowie den Befehl `xz`. Speichern Sie die ursprünglichen Bytes unter den Basenamen in `scripts/morphology-paradigms-sources.json`. Es werden unveränderbare URLs und SHA-256-Werte aufgelistet. Die Eingabedaten für die 16-Build sind die fünf MorphyNet-Ableitungs-Tabellen, ihre drei Infektions-Tabellen (der russische ZIP bleibt unverändert), zwei SIGMORPHON-Trainingsdateien und UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1` und `fin.2`. Die beiden komprimierten Eingaben sollen nicht entpackt oder umbenannt werden.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

`--check` auf dem Compiler ausschließen, um alle Wörterbücher und das Lookup-Profil erneuert zu bekommen. Normale Builds und Laufzeitanalysen benötigen keinen Zugriff auf diese Repositorys.

Regression, Review- und unverfälschte Quellproben verwenden disjunkte annotierte Wörterbücher pro Sprache. Die Review-Menge prüft Quellbeispiele nach Ausschluss konkurrierender Fälle und unmarkierter Kompositionen. Die unverfälschte Menge behält diese Konflikte für die Diagnose. Die optionale SIGMORPHON-Vergleiche messen Blattsequenzen, bei denen interne Anbindung, Kategorisierung oder inflektive Genauigkeit nicht festgestellt werden können. Die separaten Dateien für Deutsch (MorphyNet) und Polen (UniMorph) messen den Überschneidungsbereich der Nomen durch Lemma, Schreibweise, Fall und Zahl. Obere Quellen zeigen Überlappungen auf.
