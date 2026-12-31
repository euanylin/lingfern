---
title: "Lernziele und Bewertung für Lesen und Hörverstehen"
description: "Ordne den Lerneinheiten geeignete Materialien, Textbelege und Bewertungskriterien zu und erfahre, welche Aussagen die Zahlen zur Abdeckung zulassen."
---

Mit `node scripts/teaching-coverage.mjs` listest du die 36 Gruppen von Lese- und Hörzielen nach Stufe auf. Suche in den [Belegen je Zelle](../../../docs/teaching-coverage-matrix.json) nach der Einheitennummer mit `-R` oder `-L`, um Quelle, Bewertungsbedingungen und Belege für die Anwendung auf ein anderes Werk zu finden. Materialien und Zahlen richten sich nach den erfassten Eingaben.

Lesetexte und Hörmaterial bleiben auf Englisch. Auf A1–A2 erscheinen Anleitungen in der Sprache der Oberfläche, sofern eine Übersetzung verfügbar ist. Auf B1–C2 sind sie englisch. Navigation und Schaltflächen folgen auf allen Stufen der Oberflächensprache. Das gilt auch für gespeicherte Übungen.

Anfänger sollten Anleitungen ohne Hilfe ihrer Muttersprache verstehen können. In anspruchsvolleren Aufgaben unterscheiden Lernende Einschränkungen, die Zuordnung von Aussagen zu ihren Quellen, Standpunkte und offene Meinungsverschiedenheiten. Sind mehrere Deutungen plausibel, gib die Bewertungskriterien an oder lasse eine freie Antwort zu.

## Von Lerneinheiten zu Übungen {#从单元到练习}

Richte unter [Heute](https://lingfern.com/today) Lesen und Hören getrennt ein. Du kannst mehrere Themen und Aufgabentypen wählen. Wählst du nur einen Text oder eine Aufnahme aus, ergänze auf Aufforderung Material aus einem anderen Werk oder kehre zur automatischen Auswahl zurück. Zwei Ausschnitte desselben Werks belegen keine Übertragung auf ein anderes Werk.

Prüfe zuerst Lernziel und Bewertungskriterien, danach die Regeln für [Übung und Test](../../../docs/README.zh-CN.md#readme-practice). In Übungen gibt es Hinweise und nach der Abgabe auf Wunsch eine KI-Bewertung. Während eines Tests sind Hinweise und KI-Hilfe gesperrt. Die Zahlen zur Abdeckung beschreiben geprüfte Kombinationen von Aufgaben und Materialien. Sie belegen weder das Sprachniveau noch den Lernerfolg.

## Materialien und Aussagekraft der Belege {#材料与证据边界}

Das Angebot ist für Lernende ab 16 Jahren kostenlos. Spenden haben keinen Einfluss auf den Zugang. Die Lernenden wählen die Stufe passend zu ihren Zielen. Aktivitätseinträge verlieren mit der Zeit nicht an Wert. Es gibt keine Pflicht zu täglichen Serien, Ranglisten oder gesperrte Stufen. Antworten zu behalten, offline erneut zu üben und eine Übung zu verlassen hat Vorrang vor Animationen und Dekoration.

Die Zahl der Quellen ist begrenzt. Unterschiedliche Ausschnitte und Aufgaben können auch bei verschiedenen Lernzielen aus demselben Werk stammen. Prüfe anhand der Werkkennungen und der bisherigen Nutzung über alle Lernziele hinweg, ob ein Kontext neu ist. Bei zu wenig Material endet die Generierung. Behalte Quellensperren und Nutzungsbeschränkungen bei. Gib für Wiedergabe, vollständige Dekodierung und den Abgleich mit automatischer Spracherkennung (ASR) jeweils den Prüfumfang an.

## Auswahlkriterien für längere Materialien {#长材料准入边界}

Die Tabelle dient als Orientierung für die Materialauswahl. Die Länge allein bestimmt die Schwierigkeit nicht. Sie fließt auch nicht in die Bewertung ein. Auch mit kurzen Texten lassen sich anspruchsvolle Lernziele üben. Für die Fähigkeit, Informationen aus mehreren Texten zu verknüpfen, braucht es entsprechende Belege.

| Zielstufe | Lesetext in Wörtern | Hörmaterial in Sekunden |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1.200 | 120–360 |
| C2 | 700–1.800 oder mehrere Texte | 180–480 oder mehrere Hörabschnitte |

Die [Prüfliste für längere Hörtexte](../../../content/corpus/long-listening-admission.json) nennt die Bedingungen für jeden Ausschnitt. Verschiedene Ausschnitte desselben Werks zählen als eine Quelle. Bei der Veröffentlichung müssen Urheberangaben, Änderungshinweise, gegebenenfalls die Pflicht zur Weitergabe unter gleichen Bedingungen und regionale Einschränkungen erhalten bleiben.

Die [Tests für längere Hörtexte](../../../tests/spokenLongAdmission.test.ts) prüfen die Zuordnung von Werk, Aufnahme und Ausschnitt. Die Freigabe einer langen Quelle allein belegt noch keine Eignung für einen bestimmten Aufgabentyp.

## Lokale Prüfung {#本地核验}

Installiere die Abhängigkeiten nach der [Entwicklungsanleitung](../../../docs/development.md) und führe die Befehle im Projektstamm aus. Die Prüfungen verwenden die Materialien und Pakete des Repositorys. Berichte enthalten Prüfsummen der Quellen und Generatoreingaben. Die Skripte legen `private/corpus` an und behalten vorhandene Berichte bei. Verwende für jeden Durchlauf einen neuen Dateinamen mit Kleinbuchstaben, Ziffern und Bindestrichen vor der Dateiendung.

| Prüfungsgebiet | Befehl |
| --- | --- |
| Stichproben nach Stufe und Fertigkeit auf Länge, Dauer, Aufgabentypen und Bewertung prüfen | `node scripts/check-starting-points.mjs` |
| Mit allen installierten Paketen zusätzlich prüfen, ob sich dasselbe Lernziel mit einem anderen Werk üben lässt | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Abdeckung bei unterschiedlichen Lernverläufen zählen | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Der Stichprobenbericht landet standardmäßig in `private/corpus/starting-point-verification.json`. Mit `--output=private/corpus/starting-point-<name>.json` legst du eine andere Datei fest. Führe die Zählung der Abdeckung separat aus und gib über `--coverage-output` eine neue Datei an.

Im Bericht zur Abdeckung fasst `rows` die Ergebnisse unter Standardbedingungen zusammen, während `verifiedPairs` nur Aufgabenpaare auflistet, die für dasselbe Lernziel aus zwei verschiedenen Werken erstellt und auf korrekte Bewertung geprüft wurden.

Ohne Vorgaben zu Thema, Interessen oder Wiederholungsziel suchen Leseübungen auf B1–C2 und Hörübungen mit lokalen Aufnahmen zuerst nach zwei Werken, die im Lernverlauf noch nicht vorkommen. Lesetexte werden nach dem über die Prüfsumme der Quelle ermittelten Thema gruppiert, Texte ohne Kennzeichnung nach Quellenreihe. Bei Hörübungen bestimmt die Prüfsumme des installierten Pakets das Katalogthema. Jedes Paket außerhalb des Katalogs nimmt einzeln an der Auswahl teil. Bei Materialmangel kommen auch unbekannte Ausschnitte vertrauter Werke infrage.

Bei gemischten Themen erhalten Reisen, Alltag, Sprache, Ernährung, Umwelt und Sport je eine zusätzliche Chance bei der Auswahl des ersten Materials. Sind mindestens doppelt so viele andere Themen verfügbar wie Themen aus diesen sechs Kategorien, bekommt jede verfügbare der sechs Kategorien eine weitere Chance. Für das zweite Material zählt ein anderes Werk mit demselben Lernziel, ohne Themengewichtung. Automatische Downloads starten erst bei zu wenig lokalem Material. Ohne Interessenangabe hat dabei jedes geeignete Thema die gleiche Chance. Die Quellenkennzeichnung dient der Auswahl und belegt nicht das Thema jedes Ausschnitts.

Fehlt bei automatischen Hörübungen oder automatisch nach Thema ausgewählten Leseübungen ein passendes zweites Werk, können einige Aufgabentypen durch zwei Lückentexte ersetzt werden. Bei kurzen Lesetexten versucht der Generator, Tabellen- und Zuordnungsaufgaben innerhalb der Antwortgrenzen für Text und Übung vollständig zu erhalten. Zähle eine nach Installation von Zusatzmaterial wieder verfügbare Übung erst als paketübergreifende Anwendung, wenn beide Werke, Aufgabentyp, Herkunft der Aufnahme und das Ergebnis für den angeforderten Typ geprüft sind. Ein ausdrücklich gewählter Aufgabentyp wird nicht durch Lückentexte ersetzt.

## Grenzen der Schlussfolgerungen {#证据与结论限制}

Zählungen, Fundstellen und gespeicherte ASR-Abgleiche ersetzen weder die Prüfung des genauen Quelltexts oder Transkripts noch die Prüfung von technischer Qualität, Bewertung und gegebenenfalls Offline-Wiederherstellung.

Regelbasierte Aufgaben belegen die Leistung bei den aufgeführten Lernzielen unter den jeweiligen Bedingungen. Für CEFR-Einstufungen, Prüfungsergebnisse, θ, Standardfehler und Lernerfolg sind eigene Messdaten nötig. Rückschlüsse auf Sprachkompetenz erfordern zudem eine kalibrierte Aufgabensammlung, repräsentative Antworten, Vergleiche der Verfahren und Belege für die Gültigkeit der Interpretation. Siehe die [Niveaubeschreibungen](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), [Deskriptoren](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) und [Nachweise zur Zuordnung von Prüfungen](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) des Europarats. Die [Abnahmekriterien für die Veröffentlichung](../../../docs/release-runbook.md#acceptance-boundaries) beschreiben Umfang und Bedingungen der Produktprüfungen.
