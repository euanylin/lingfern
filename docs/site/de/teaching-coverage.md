---
title: "Lernziele und Bewertung für Lesen und Hörverstehen"
description: "Ordne den Lerneinheiten geeignete Materialien, Textbelege und Bewertungskriterien zu und erfahre, welche Aussagen die Zahlen zur Abdeckung zulassen."
---

Mit `node scripts/teaching-coverage.mjs` listest du die 36 Gruppen von Lese- und Hörzielen nach Stufe auf. Suche in den [Belegen je Zelle](../../../docs/teaching-coverage-matrix.json) nach der Einheitennummer mit `-R` oder `-L`, um Quelle, Bewertungsbedingungen und Belege für die Anwendung auf ein anderes Werk zu finden. Materialien und Zahlen richten sich nach den erfassten Eingaben.

Die englischen Materialien werden in ihrer ursprünglichen Form übernommen. A1–A2 Die Anleitung erfolgt in der Sprache des jeweiligen Interface; B1–C2 Die Anleitung erfolgt in Englisch. Die Navigations- und Bedienknöpfe folgen ebenfalls der Sprache des Interface. Die gespeicherten Übungen werden ebenfalls nach dieser Regel angezeigt.

Die grundlegende Anleitung sollte so gestaltet sein, dass Lernende ohne Kenntnisse der Muttersprache verstehen können. Bei anspruchsvolleren Aufgaben müssen Unterschiede hinsichtlich der Beschränkung, der Zugehörigkeit, der Positionierung und offener Diskrepanzen unterschieden werden. Sollten mehrere sinnvolle Interpretationen bestehen, sollte ein Bewertungsgrundlage klar definiert oder eine offene Antwortmöglichkeit eingeräumt werden.

## Von Lerneinheiten zu Übungen {#从单元到练习}

In [Heute](https://lingfern.com/today) können sowohl Lesefähigkeiten als auch Hörfähigkeiten eingestellt werden. Es ist möglich, mehrere Themen und Fragetypen auszuwählen. Wenn Sie nur ein einziges Werk auswählen, sollten Sie nach dem Hinweis ein weiteres Werk aus einer anderen Quelle auswählen – oder die Einstellung wieder auf „Automatische Auswahl“ stellen. Zwei Abschnitte, die aus demselben Werk stammen, können nicht als Beweis für eine andere Quelle verwendet werden.

Beim Prüfen der Aufgaben werden zunächst die Einheitenziele und die Bewertungsregeln abgeglichen, danach wird zwischen [Übung und Test](../../../docs/README.zh-CN.md#readme-practice) unterschieden. Übungen bieten Hinweise; nach der Abgabe kann ein AI-Feedback angefordert werden. Während des Tests werden keine Hinweise oder AI-Unterstützung bereitgestellt. Die Anzahl der abgedeckten Einheiten spiegelt die überprüften Aufgaben- und Materialkombinationen wider und kann nicht zur Schlussfolgerung über den Lernstand oder den Lernerfolg verwendet werden.

## Materialien und Aussagekraft der Belege {#材料与证据边界}

Die Kurse sind ab 16 Jahren verfügbar, kostenfrei und werden durch Spenden nicht eingeschränkt. Lernende können je nach Ziel ein unterschiedliches Niveau wählen. Aktivitätsprotokolle werden nicht abgeleitet, es gibt keine zwingende Fortsetzung, Ranglisten oder Level-Entlade-Mechanismen. Die Fähigkeit des Lernenden, Antworten zu speichern, offline zu wiederholen oder den Lernprozess zu beenden, hat Vorrang gegenüber Animationen oder Dekorationen.

Grenzen des Quellpools und Überschneidungen zwischen Zielen. Verschiedene Abschnitte, Fähigkeiten und Fenster können dennoch aus demselben Original stammen. Bei der Prüfung im neuen Kontext gelten die Identifikatoren des Originals und die Protokolle über interne Kontakte zwischen Zielen. Bei unzureichendem Material wird die Generierung gestoppt und der Quellfrost sowie die Rechtsbeschränkungen werden beibehalten. Die Software-Abspielung, die vollständige Dekodierung und die ASR-Konsistenz werden jeweils im Rahmen der jeweiligen Prüfung beschrieben.

## Auswahlkriterien für längere Materialien {#长材料准入边界}

Die folgende Tabelle dient als Referenz für die Auswahl von Materialien. Die Länge kann die Schwierigkeit nicht allein bestimmen und wird nicht bei der Bewertung berücksichtigt. Kurze Texte können zur Übung von anspruchsvollen Zielen verwendet werden, eine übergeschichtliche Kompetenz erfordert entsprechende Belege.

| Ziel | Wörterzahl lesen | Sekunden der Hörfunkaufnahme |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 oder mehrere | 180–480 oder mehrere Abschnitte |

[Liste zur Genehmigung von Hörmaterialien](../../../content/corpus/long-listening-admission.json) dokumentiert die Anwendungsvoraussetzungen pro Abschnitt. Verschiedene Schnitte aus demselben Original zählen als eine Quelle. Veröffentlichte Abschnitte müssen die Urheberrechte, Änderungshinweise, die entsprechende Lizenzbedingung „Same Way Share“ und geografischen Beschränkungen beibehalten.

[Langhöreingangstest](../../../tests/spokenLongAdmission.test.ts) umfasst Originaltexte, Aufnahmen und Abschnittsabgleich. Der Zugriff auf den langen Originaltext ersetzt keine Beweise für spezifische Aufgabentypen.

## Lokale Prüfung {#本地核验}

Installieren der Abhängigkeiten nach den [Entwicklungsanweisungen](../../../docs/development.md), im Hauptverzeichnis des Projekts ausführen. Prüfen Sie die Materialien und Ressourcen im Repository sowie die Quellen der Berichte und die Hash-Werte der Eingabedaten. Der Skript erzeugt `private/corpus` und behält bestehende Berichte. Bei erneutem Ausführen wird ein neuer Dateiname verwendet, wobei der Namenbestand aus kleineren Buchstaben, Ziffern und Bindestrichen bestehen darf.

| Prüfungsgebiet | Befehl |
| --- | --- |
| Pro Niveau und Fähigkeitsstufe stichprobenartig prüfen, um Länge, Dauer, Aufgabentypen und Bewertung zu überprüfen | `node scripts/check-starting-points.mjs` |
| Prüfen Sie nach der Installation aller Ressourcenpakete, ob ein anderes Gerät mit demselben Ziel üben kann. | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Zählen der Abdeckung basierend auf Lernverfolgungsbedingungen | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Der Samplebericht wird standardmäßig als `private/corpus/starting-point-verification.json` gespeichert und kann mit `--output=private/corpus/starting-point-<name>.json` als neues Dokument gespeichert werden. Die Statistik wird separat ausgeführt und erfordert das Argument `--coverage-output` für die Angabe der neuen Datei.

Ohne spezifizierte Themen, Interessen oder Wiederholungsziele sucht B1–C2 bei der Hörübung zunächst zwei bisher unberührte Originalwerke, während die Lesung nach Themen gruppiert wird, die der Quellhash entspricht, und unbeschriftete Materialien nach Quellserie. Bei der Hörübung wird das Thema im Verzeichnis nach dem Installationspaket-Hash gesucht; Pakete außerhalb des Verzeichnisses werden separat zur Auswahl genutzt. Selbst bei unzureichendem Material können bekannte Originalwerke mit bisher nicht genutzten Abschnitten verwendet werden.

Beim Extrahieren des ersten Materials erhalten die Themen Reise, Alltag, Sprache, Ernährung, Umgebung und Bewegung jeweils eine zusätzliche Auswahlmöglichkeit, wenn sie mit anderen Kategorien vermischt werden. Sobald die Anzahl der anderen Kategorien das Doppelte der anwählbaren Kategorien aus den sechs genannten Themen erreicht, erhält jede Kategorie eine zusätzliche Auswahlmöglichkeit. Das zweite Material wird aus anderen ursprünglichen Quellen ausgewählt, die das gleiche Lernziel unterstützen, und wird nicht themenbezogen gewichtet. Wird automatisch heruntergeladen, sobald die lokalen Materialien nicht ausreichen, und bei fehlender Interessenpräferenz sind die Chancen für jedes geeignete Thema gleich. Die Quellmarkierung dient ausschließlich der Stichprobe und kann nicht verwendet werden, um das tatsächliche Thema eines ausgewählten Textes zu bestimmen.

Bei fehlenden geeigneten Originalversionen für den zweiten Teil der Aufgaben werden einige Aufgabentypen auf ein Paar mit Leerzeichen zurückgegriffen. Bei kurzen Lesetexten werden vollständige Tabellen- und Paarungsfragen innerhalb der Grenzen für Material und Anteil der Übungsgruppe priorisiert beibehalten. Nach der Installation von Ergänzungsmaterialien können Übungen nur dann als Teil der übergeordneten Anwendung berechnet werden, wenn beide Originalversionen, die Aufgabentypen, die Audioaufnahmen sowie die generierten Ergebnisse für die spezifizierten Aufgabentypen überprüft und bestätigt wurden. Wenn die Art der Aufgabe festgelegt wird, wird sie automatisch nicht in eine Lügensache umgewandelt.

## Grenzen der Schlussfolgerungen {#证据与结论限制}

Zählen, Kandidatensuche und Caching von ASR-Alignment können keine genaue Quelltext-/Transkriptionsqualität, technische Qualität, didaktische Bewertung oder die Prüfung der Offline-Recovery ersetzen.

Die Evidence für Regel-Aufgaben wird ausschließlich für die Darstellung von Lernzielen unter Bedingungen von Tabellenkonditionen bereitgestellt. CEFR-Fähigkeitsabschätzungen, Prüfungsergebnisse, θ, Standardfehler und Lernwirkungen erfordern eigenständige, unabhängige Evidence. Die Fähigkeitsableitung erfordert zudem Kalibrierung des Fragebuchs, repräsentativer Antwortdaten, Algorithmusvergleiche sowie Evidence bezüglich der Interpretationsvalidität. Siehe die [Einstufungsbeschreibung](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions) des Europäischen Rates, [Beschreibungen der Merkmale](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) sowie [Beweise zur Verbindung mit dem Prüfungsprozess](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr). Die Umfang und Bedingungen für die Produktakzeptanz sind in [den Akkzeptanzgrenzen für die Veröffentlichung](../../../docs/release-runbook.md#acceptance-boundaries) beschrieben.
