---
title: "Handbuch zum Strukturbaum-Editor"
description: "Erzeuge Bäume aus Sätzen, Klammerausdrücken oder Wörtern. Vergleiche theoretische Ansätze und Wortanalysen, passe Knoten an und wähle ein Ausgabeformat."
---

Öffne in der Bibliothek den [Strukturbaum](https://lingfern.com/library/trees). Wähle den Seitentitel „Syntaxbaum“ oder „Morphologiebaum“, um den Modus zu wechseln. Für **Analysesprache** ist **Automatisch** voreingestellt. Bei jeder Baumerstellung erkennt der Editor die Sprache auf deinem Gerät anhand der Schrift, [ELD](https://github.com/nitotm/efficient-language-detector-js) und der lokalen Wörterbücher. Bei geklammerten Bäumen prüft er die Wörter in den Blättern. Ein Wechsel der Oberflächensprache lässt die Analysesprache unverändert.

Kurze Wörter, gemischtsprachige Texte und eng verwandte Sprachen sind schwer zu unterscheiden. Bei unklaren Hinweisen verwendet der Editor meist englische Regeln. Bei Baumtypen mit Theorievorlagen kannst du unter **Theorie** neben dem Seitentitel eine Sprache festlegen oder „Automatisch“ in einer eigenen Vorlage speichern.

Englische Syntax lässt sich lokal analysieren. Die Morphologie unterstützt alle 26 Sprachen des Menüs lokal. Wörterbücher und Regeln unterscheiden sich je nach Sprache, sodass unbekannte Wörter ungeteilt bleiben können. Fehlt ein lokaler Parser für die gewählte Sprache und Baumart, öffnet die **Eingabetaste** im Quelltextfeld den KI-Assistenten und sendet den Satz oder das Wort an das eingestellte Modell. Gesendet werden die aktuelle Eingabe, die Analyseeinstellungen und die aktivierten Anweisungen. Baum und Chatverlauf bleiben außen vor. Mit **Umschalt+Eingabe** fügst du eine neue Zeile ein. Bäume in Klammernotation, eingerückte Gliederungen, Dependenznotation, Wortbildungsschritte und importierte Dateien werden lokal verarbeitet. Bei einem Fehler wird der Text nicht automatisch weitergeleitet.

Wenn du offline bist, kein Modell eingerichtet ist oder die Analyse fehlschlägt, bleiben Baum und Eingabe erhalten. Richte das Modell ein oder stelle die Verbindung wieder her und drücke zum erneuten Versuch **Enter**. Der Editor prüft Ausgangstext, Wortfolge und Struktur, bevor er das Ergebnis anwendet. Du kannst es rückgängig machen. Änderungen am Ausgangstext während der Analyse machen die laufende Anfrage ungültig.

Ein Wechsel des Baumtyps oder der Theorie sendet den Ausgangstext nie automatisch. Bei Sprachen, die den Assistenten benötigen, versucht der Editor zunächst, lokal zwischen Konstituenzstruktur, X′-Struktur und BPS zu wechseln. Dazu müssen Text und Sprache unverändert sein und der erzeugte Baum darf keine manuellen Änderungen enthalten. Fehlen Wortarten, verwendet ein Teilbaum eine eigene Theorie oder scheitert die Prüfung, bleibt das Original auf der Zeichenfläche. Für eine neue Analyse wähle unter **Theorie** eine Vorlage, dann **Für die nächste Analyse verwenden** und drücke im Textfeld **Enter**.

Probiere 我读书 („Ich lese Bücher“). Untersuche mit **DP TP CP** die Köpfe und Zwischenprojektionen von CP, TP und DP. Achte mit **GB NP IP CP** auf IP und die Subjektspur im Prädikat. Liefert der Assistent genug Angaben zu Konstituenten und Wortarten, ergänzt der Editor die Projektionen lokal nach der gewählten Theorie. Bei unklarer Struktur kann er dasselbe Modell einmal um Korrektur bitten. Bleibt ein Konflikt bestehen, bleibt der ursprüngliche Baum erhalten. Auch nach erfolgreicher Prüfung können Wortart, Anbindung oder Bedeutung mehrdeutig sein.

## Einen Baum erstellen und bearbeiten {#建树与编辑}

Unter **Syntaxbaum** stehen Konstituentenbäume, vereinfachte und mit Merkmalen versehene Bäume, X′-Strukturen, BPS, Dependenzbäume und CCG-Ableitungen zur Wahl. Gib einen englischen Satz, eine Wortgruppe, einen geklammerten Baum oder eine eingerückte Gliederung ein. `Enter` zeichnet den Baum, `Shift+Enter` fügt einen Zeilenumbruch ein.

- Liegt der Fokus auf einem Knoten, führen `↑` und `↓` in Baumreihenfolge zum vorherigen oder nächsten sichtbaren Knoten. `←` führt zum sichtbaren Elternknoten, `→` zum ersten sichtbaren Kind. `Home` und `End` springen zum ersten und letzten Knoten. Die Auswahl bleibt dabei erhalten.
- Wähle einen Knoten mit der Leertaste aus und drücke `Enter`, um die Beschriftung zu ändern. Ein Rechtsklick, langes Drücken oder `Shift+F10` öffnet das Knotenmenü. Mit `8` siehst du die Tastenkürzel.
- Wenn **Bewegung** verfügbar ist, aktiviere die Funktion und ziehe die Konstituente zum neuen Elternknoten. Mit der Tastatur startest du die Bewegung am Ausgangsknoten mit `5`, gehst mit den Pfeiltasten zum neuen Elternknoten und bestätigst mit `Enter`. `Esc` beendet den Modus. Im Dependenzbaum ändert sich der Kopf, die Wortfolge bleibt gleich.

Direkt vom selben Kopf abhängige Wörter folgen der angezeigten Wortfolge. Screenreader können Ebene, Position unter Geschwisterknoten und Beschriftung des Elternknotens ausgeben, gegebenenfalls auch die Dependenzrelation und die Nummer bei gleichen Beschriftungen. Beim ersten `Kim` bedeutet `saw · nsubj · 1/2`, dass es das Subjekt von `saw` ist und der Baum zweimal `Kim` enthält.

Öffne **Stil** neben dem Titel, um das Aussehen des Baums zu ändern. Es erscheinen nur passende Optionen. **Bewegungspfeile** ist zum Beispiel bei sichtbaren Bewegungsbeziehungen oder Blattverbindungen verfügbar. Der Editor speichert deine Einstellungen im lokalen Profil für neue und erneut erzeugte Syntaxbäume. Beim Öffnen eines gespeicherten Baums siehst du dessen eigenen Stil. Das bloße Ansehen ändert deine Einstellungen nicht. Änderst du an einem älteren Baum eine Option, wird nur diese Einstellung aktualisiert. Mit **Zurücksetzen** gilt der Standardstil für diesen und künftige Bäume. Die Einstellung für Bewegungspfeile wird getrennt gespeichert.

**Stil → Bewegungspfeile** ist standardmäßig deaktiviert. Ist die Option aktiv, führt jeder Pfeil von einer Spur oder einer tieferen Kopie zur nächsten sichtbaren Landeposition derselben Kette. Je nach Platz schließt die Linie seitlich oder unten am Knoten an. Fehlen Spuren oder Kopien, prüfe unter **Theorie → Anzeige** die Einstellungen für leere Kategorien und tiefere Kopien. Beim Ausblenden der Pfeile bleiben Bewegungsrelationen und Indizes erhalten.

Die Baumhierarchie und die gemeinsamen Indizes bestimmen die Reihenfolge einer Bewegungskette, unabhängig von Schriftrichtung und Position der Knoten. Verläuft die Kette durch Teilbäume mit verschiedenen Theorien, gilt an jeder tieferen Position die Einstellung für Spuren oder Kopien des jeweiligen Teilbaums. Nach einem Wechsel des Baumtyps verbindet der Editor nur Positionen, die in der neuen Struktur erhalten sind. CCG-Ableitungen stellen Extraktion durch Kategorien und Kombinationsregeln dar und verzichten auf Pfeile für Phrasenbewegungen.

Bei **Oben** verlaufen die Ebenen von der Wurzel abwärts. **Blätter ausrichten** stellt alle Blätter in eine Reihe. Bei **Unten** beginnen die Ebenen an den Blättern und verlaufen aufwärts. Bewegungslinien umgehen Knoten, Äste und andere Pfeile auf kurzen Wegen. Bei ausgerichteten Blättern oder unterer Ausrichtung können sie unter der letzten Reihe verlaufen. An unvermeidbaren Kreuzungen bleibt eine kleine Lücke. Im Dependenzbaum zeigen die Bögen auf die abhängigen Wörter. Die Relationsnamen stehen über den Bögen.

Aktiviere unter **Stil** die Option **Dreiecke für Wortgruppen**, um einfache Phrasen wie `the old book` zu einem Blatt mit einem Dreieck darüber zusammenzufassen. Mit **Aufeinanderfolgende Wörter gruppieren** kannst du unabhängig davon benachbarte Wörter neben einem Modifikator gruppieren. Die automatische Gruppierung erhält Teilsatzgrenzen, Spuren und Bewegungsindizes. Schalte beide Optionen aus, um zur Wort-für-Wort-Analyse zurückzukehren. Hast du eine gruppierte Phrase oder ihre Struktur manuell bearbeitet, nutze dafür „Rückgängig“.

Im Stilbereich kannst du Knoten nach Typ einfärben, gleich beschriftete Nichtterminalknoten nummerieren, Linien zu Blättern ausblenden und Ausrichtung, Schriftart, Schriftgröße sowie Ebenenabstände anpassen. Die automatische Nummerierung ändert nur die Anzeige und überspringt vorhandene Indizes. Verwendet eine Bewegungskette bereits ₁ und ₂, beginnt die Nummerierung bei ₃. Aktiviere **Live-Vorschau der Klammerstruktur**, damit sich die Zeichenfläche bei jeder gültigen Klammereingabe aktualisiert. Manuell eingegebene Verzweigungen bleiben erhalten. Setze mehrere Wörter eines Knotens in doppelte Anführungszeichen oder aktiviere vor der Eingabe **Aufeinanderfolgende Wörter gruppieren**. Das Eingabefeld hebt das Klammerpaar um die Schreibmarke hervor.

### Einen Offline-Parser für Englisch auswählen {#选择英语离线分析器}

Öffne **Parser** oberhalb des Syntaxbaums oder wähle unter **Offline-Inhalte → Nachschlagewerke → Syntaxbaum** einen Baumtyp. Die Option **Automatisch den genauesten installierten Parser verwenden** ist standardmäßig aktiviert. Für jeden Baumtyp prüft der Editor die Modelle in der Reihenfolge der Tabelle. Er verwendet das erste vom Gerät unterstützte Modell, das mit allen benötigten Ressourcen installiert ist. Ist keines verfügbar, gelten die integrierten Regeln. Die automatische Auswahl startet keinen Download.

Wähle einen Parser im Menü oder deaktiviere die automatische Auswahl, um den aktuellen Parser beizubehalten. Die Wahl wird auf diesem Gerät für jedes Profil und jeden Baumtyp getrennt gespeichert. Die Installation eines neuen Modells ändert die manuelle Auswahl nicht. Fehlt das gewählte Modell, nutzt der Editor vorübergehend eine Alternative. Installiere das Modell erneut oder aktiviere die automatische Auswahl wieder.

| Baumtyp | Verfügbare Modelle | Wenn das gewählte Modell nicht verfügbar ist oder das Ergebnis die Prüfung nicht besteht |
| --- | --- | --- |
| Konstituentenbaum | AJ-BERT, Stanza, Charniak | Bei Auswahl von AJ-BERT oder Stanza versucht es der Editor mit Charniak, falls installiert. Bei Bedarf greift er auf die integrierten Regeln zurück. |
| Dependenzbaum | Stanza, UDPipe | Bei einem Ausfall von Stanza versucht es der Editor mit UDPipe und danach mit den integrierten Regeln. |
| CCG-Ableitungsbäume | Hol-CCG | Mit integrierten Regeln können teilweise Ableitungen unvollständig sein |
| X-bar, BPS, Vereinfachter Phrasenbaum, Merkmalannotierter Baum | Stanza, Charniak | Fällt Stanza aus, versucht es der Editor mit Charniak, sofern installiert, und greift bei Bedarf auf die integrierten Regeln zurück |

Wähle **Integrierte Regeln**, um ohne Modelle zu arbeiten und deine Downloads zu behalten. Das Menü zeigt je Modell den Installationsstatus oder die gesamte Downloadgröße. Beide Stanza-Modelle und AJ-BERT verwenden UDPipe. Fehlende Abhängigkeiten werden automatisch mitgeladen. Für die Offline-Suche kannst du außerdem **Englisches Wörterbuch** auswählen. Prüfe die Ressourcen und ihre Größe und wähle **Herunterladen und installieren**.

Die Schaltfläche **Parser** zeigt deine bevorzugte Einstellung. Bei englischen Bäumen, die in dieser Sitzung erstellt wurden, steht der tatsächlich verwendete Parser über dem Eingabefeld. Im Bereich **Aktueller Baum** bedeutet „Stanza → UDPipe“, dass der Editor das Ergebnis von UDPipe verwendet hat. Beim Wechsel des Parsers bleiben der Baum, der noch nicht abgeschickte Text und der Verlauf zum Rückgängigmachen erhalten. Klicke bei einem automatisch erstellten Baum ohne manuelle Änderungen auf **Erneut analysieren**. Bei manuell bearbeiteten Bäumen, Bäumen in Klammernotation und noch nicht abgeschickten Eingaben ist die Schaltfläche ausgeblendet. Du kannst den Text weiterhin mit der Eingabetaste im Eingabefeld abschicken.

#### AJ-BERT auf Smartphones, Tablets und Computern verwenden {#桌面端使用-aj-bert}

1. Wähle im Bereich **Parser** für englische Konstituentenbäume das Paket AJ-BERT. Lass die automatische Auswahl aktiviert, damit AJ-BERT nach der Installation Vorrang hat. Der erste Download von AJ-BERT zusammen mit UDPipe umfasst etwa 158.3 MiB, bei bereits installiertem UDPipe etwa 142.2 MiB. Charniak als Ersatz benötigt zusätzlich rund 7 MiB. Halte für die Erstinstallation aller drei Pakete etwa 331 MiB frei. Nachdem der Browser die temporären Dateien gelöscht hat, belegen die Pakete rund 165.3 MiB. Die Seite kann im Betrieb mehr als 1 GiB Arbeitsspeicher benötigen.
2. Prüfe die ausgewählten Ressourcen und wähle **Herunterladen und installieren**. Wähle nach dem Download **Erneut analysieren** oder drücke im Eingabefeld Enter. AJ-BERT ist nur für englische Konstituentenbäume verfügbar und benötigt einen Browser mit WebAssembly SIMD.
3. Schlägt die Dateiprüfung fehl, stelle die Verbindung wieder her, klappe **Erneut herunterladen** auf und repariere nur das genannte Paket. Wähle bei knappem Arbeitsspeicher **Charniak · Sparsam**. Mit der manuellen Wahl von **Stanza · Standard** legst du den Standardmodus fest. Für die übliche Reihenfolge aktiviere erneut **Automatisch den genauesten installierten Parser verwenden**.

Die automatische Auswahl berücksichtigt die verfügbaren Ressourcen vor dem Beginn der Analyse. Wird zuerst AJ-BERT ausgewählt, ist der Parser aber pausiert oder besteht das Ergebnis die Prüfung nicht, überspringt der Editor Stanza und versucht es mit Charniak, falls installiert. Nur bei Bedarf greift er auf die integrierten Regeln zurück. So wird verhindert, dass zwei große Modelle für den gleichen Satz hintereinander geladen werden. AJ-BERT, zwei Stanza-Pakete und Hol-CCG werden direkt aus der Bibliothek heruntergeladen. Die morphologischen Wörterbücher sind in der Anwendung enthalten und lassen sich ohne diese Syntaxmodelle verwenden.

Prüfe bei langen Sätzen besonders das Prädikat des Hauptsatzes, die Grenzen der Teilsätze und die Leerstellen. Vergleiche mehrere mögliche Lesarten der Reihe nach.

### Lange englische Sätze und Zeichensetzung {#英语长句和标点}

In `Which report did she say that John filed before the train arrived?` haben `Which report` und die Spur nach `filed` denselben Index. Der mit `before` eingeleitete Temporalsatz bezieht sich auf `filed`. Enthält das Subjekt einen Relativsatz, erhalten das Relativpronomen und seine Spur einen eigenen Index. Nach Verben des Empfehlens oder Forderns kann ein Satz mit `that` im Subjunktiv stehen. Die Grundform des Verbs erhält die Kennzeichnung `VB`. Der X′-Baum markiert diese Lesart mit `T subj`.

Setze das Fragewort gedanklich an seine ursprüngliche Stelle zurück. So findest du seine Spur. `Who did she tell not to leave?` fragt nach der Person, die die Anweisung erhielt. Die Spur steht hinter `tell`. In `Which book did she tell him not to read?` ist diese Stelle schon durch `him` besetzt. Die Spur folgt auf `read`. In beiden Sätzen verneint `not` das Prädikat der Infinitivgruppe.

Das funktioniert auch bei ausgelassenem Relativpronomen. In `The book we have is old.` beschreibt `we have` das Substantiv `book`. Die Objektlücke folgt auf das Vollverb `have`. In `The book we have bought is old.` bildet `have` als Hilfsverb das Perfekt. Die Lücke steht hinter `bought`. Das Prädikat des Hauptsatzes lautet in beiden Fällen `is old`.

Prüfe auch bei eingebetteten Fragen die Objektposition. In `She asked which book to read.` ist `which book` das Objekt von `read`. In `What did you use to open the door?` hat `open` mit `the door` bereits ein Objekt. `What` fragt nach dem verwendeten Werkzeug. Die Spur folgt deshalb auf `use`.

Prüfe, welche Einheiten miteinander verbunden sind. In `She knows who he is and where he lives.` sind beide eingebetteten Fragen Komplemente von `knows`. In `I knew what it was and told him.` sind zwei Verbalphrasen koordiniert, eine mit `knew` und eine mit `told`.

Eine Form auf `-ing` kann auch ein Substantiv näher bestimmen. Vergleiche `I think that washing machines save time.` und `I think that washing machines saves time.`. Im ersten Satz sparen Waschmaschinen Zeit. Der Kopf des Subjekts im Plural ist `machines`. Im zweiten spart das Waschen von Maschinen Zeit. Hier ist `washing machines` ein [Subjektsatz](https://universaldependencies.org/en/dep/csubj.html) und `machines` das Objekt von `washing`. Ist die Form des Verbs nicht eindeutig, hilft der Kontext.

Fehlt `that`, prüfe zunächst, welche Komplemente das vorangehende Verb zulässt. In `I think reading matters.` ist `reading` das Subjekt von `matters` und der ganze Nebensatz das Komplement von `think`. In `I remember reading books.` ergänzt `reading` direkt das Verb `remember`. Dabei ist `books` das Objekt von `reading`.

#### Satzzeichen und Zitate {#标点和引语}

Für Konstituentenbäume gilt [Abschnitt 3 der Richtlinien zur Zeichensetzung der Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf). In `[. ?]` bezeichnet der Punkt die Kategorie der Satzschlusszeichen. Das Fragezeichen stammt aus dem Text. Satzschlusszeichen stehen in der Regel auf der äußersten Ebene, Satzzeichen in Zitaten bleiben im Zitat. Der vereinfachte Baum lässt Satzzeichen weg. Auch ohne Fragezeichen kann der Parser Fragen an Fragephrasen und Inversion erkennen. Die Zeichensetzung im Text bleibt unverändert.

Der Abhängigkeitsbaum folgt der [punct-Regel von Universal Dependencies](https://universaldependencies.org/u/dep/punct.html). Ein Komma zwischen gleichgeordneten Gliedern hängt meist am folgenden Glied. Paarige Anführungszeichen, Klammern und Kommas um Einschübe hängen möglichst am selben Kopf der umschlossenen Einheit. Bei manueller Eingabe und Import bleiben die ursprünglichen Annotationen erhalten.

In `“Can I go?” asked my sister.` ist `sister` das Subjekt von `asked`. Das Prädikat der direkten Rede, `go`, hängt als [ccomp](https://universaldependencies.org/u/dep/ccomp.html) von `asked` ab. Das Fragezeichen gehört zu `go`, der Schlusspunkt zu `asked`. In `They will, I think, arrive early.` ist der Begleitsatz eingeschoben. Sein Prädikat `think` hängt als [parataxis](https://universaldependencies.org/u/dep/parataxis.html) von `arrive` ab.

In `“Which book,” the teacher asked us, “did you buy?”` bilden die beiden Teile der direkten Rede eine einzige Frage. `Which book` entspricht weiterhin der Objektposition von `buy`. Der Kopf des eingeschobenen Begleitsatzes ist `asked`. Beide Paare von Anführungszeichen, beide Kommas und das Fragezeichen bleiben an ihrem Platz. Setzt jemand wie in `I — I think it works.` neu an, fassen die lokalen Regeln das erste `I` und den Gedankenstrich unter `EDITED` zusammen. Im Dependenzbaum hängt das erste `I` als [reparandum](https://universaldependencies.org/u/dep/reparandum.html) vom zweiten ab.

Ein Frageanhängsel hat ein eigenes Subjekt und Prädikat. In `She will leave, won’t she?` gehört das Komma zum Frageanhängsel. Dessen Hilfsverb hängt als [parataxis](https://universaldependencies.org/u/dep/parataxis.html#tag-questions) von `leave` ab. Das abschließende Fragezeichen gilt für die gesamte Frage.

Auf ein Komma kann auch eine vollständige Frage, eine Bitte oder ein Diskursmarker folgen. In `She is right, do you agree?` hat `agree` ein eigenes Subjekt `you` und ein Hilfsverb `do`. In `Close the door, please.` hängt `please` als `discourse` von `Close` ab. Zwei Verben können sich ein Subjekt teilen, etwa `made` und `washed` in `She made dinner, washed the dishes.`. Das Komma gehört dann zum zweiten Verb.

In `@Mina, I agree.` ist `I` das Subjekt. Der Name `@Mina` hängt als [Vokativ](https://universaldependencies.org/en/dep/vocative.html) von `agree` ab. Das Komma gehört zum Vokativ. In `@Mina replied.` ist der Kontoname selbst das Subjekt. Ein ausdrücklicher Quellenhinweis mit Doppelpunkt beim Weiterverbreiten eines Beitrags, etwa `RT @Mina:`, bleibt nach [Tweebank](https://aclanthology.org/N18-1088/) auf der Diskursebene.

Die automatische Dependenzanalyse unterscheidet nach den [UD-Regeln zur Tokenisierung des Englischen](https://universaldependencies.org/en/index.html#tokenization-and-word-segmentation) zwischen orthografischen Einheiten und syntaktischen Wörtern. Im Konstituentenbaum kann `well-known` eine Einheit bilden, während der Dependenzbaum `well`, den Bindestrich und `known` einzeln zeigt. Wörter mit Präfix wie `e-mail` bleiben zusammen. In `15%` hängt die Zahl vom Prozentzeichen ab. Die Annotation von Bindestrichen, Abkürzungen und Satzzeichen variiert je nach Korpus.

#### Zeitangaben, Subjekte und Ellipsen {#时间主语和省略}

Achte darauf, worauf sich eine Zeitangabe bezieht. In `I am leaving at 8am.` ist das erste `am` ein Hilfsverb. Das zweite `am` präzisiert die Uhrzeit `8`. In `The 8 pm meeting was short.` bezieht sich die gesamte Zeitangabe auf `meeting`, den Kopf der Subjektphrase. In `Next year we will start.` lässt sich `Next year` auch ohne Komma als Zeitangabe am Satzanfang erkennen.

Bei einer Extraposition wie `It is clear that they left.` erhält `It` die Relation [expl](https://universaldependencies.org/u/dep/expl.html). Das Prädikat `left` des nachgestellten Subjektsatzes hängt als [csubj](https://universaldependencies.org/en/dep/csubj.html) von `clear` ab. Wozu eine Präpositionalphrase gehört, wo ein Relativsatz endet oder was ausgelassen wurde, lässt sich mitunter erst aus dem Kontext erschließen. Ein `?` im CCG-Baum zeigt, dass der Parser die Kategorien an dieser Stelle nicht kombinieren konnte.

Fehlt im Infinitiv das Verb, etwa in der Antwort `I want to.`, folgt der Dependenzbaum den [UD-Regeln zur Ellipse](https://universaldependencies.org/v2/ellipsis.html). Das verbleibende `to` steht für das Komplement und erhält die Relation `xcomp`. Das ausgelassene Verb wird nicht ergänzt.

Für Fragen mit einer Kopula gelten die [UD-Richtlinien für englische Kopulaverben](https://universaldependencies.org/en/dep/cop.html). In `What is that?` ist `What` das Prädikativ und zugleich die Wurzel des Dependenzbaums. Das Subjekt ist `that`. In `What is wrong?` ist `What` das Subjekt und `wrong` die Wurzel. Auf das Subjekt kann ein Relativsatz ohne sichtbares Relativpronomen folgen. Vergleiche `What is the book he is reading?` und `What is the teacher you met doing?`. In der ersten Frage beschreibt `he is reading` das Substantiv `book`. In der zweiten gehört `doing` zum Prädikat des Hauptsatzes.

### Klammerschreibweise mit Kategorien {#带标签的括号记法}

Beim Kopieren eines Dependenzbaums enthält jede Zeile die Wortnummer, die Wortform, die Nummer des Kopfes und die Dependenzrelation. Für andere Syntaxbäume verwendet der Editor [beschriftete eckige Klammern](https://lexicon.hum.uu.nl/zoek.pl?lemma=Labeled+bracketing&lemmacode=577). In jedem Klammerpaar steht zuerst die Kategorie, dann folgen die Kindknoten in Wortreihenfolge, etwa `[S [NP [DT The] [NN student]] [VP [VBD left]]]`. Setze mehrere Wörter eines Blatts in doppelte Anführungszeichen wie in `[NP "the student"]`. Fügst du den Text unverändert in dieselbe CCG-Ableitung ein, bleibt der Baumtyp erhalten. Verwende JSON, um Typ und Analyseeinstellungen auf einem anderen Gerät oder einer neuen Zeichenfläche wiederherzustellen.

Phrase und Spur tragen denselben Index. In `[CP [DP_i [D Which] [N book]] [C′ [C did] [TP [DP Jo] [VP [V read] [DP t_i]]]]]` verweist `t_i` auf die gesamte Phrase `DP_i`. Auch `DP_1` und `t_1` sind möglich. `V^0` bezeichnet den Kopf mit hochgestellter Null. Tiefgestellte Buchstaben können auch für niedrige Kopien verwendet werden, z. B. `[DPᵢ Kim]` und `⟨Kim⟩ᵢ`. Bei weiteren Bewegungsschritten bleibt der ursprüngliche Index erhalten. Gibt es mehrere tiefere Positionen, wähle an der Stelle, die du wiederherstellen möchtest, **Bewegung lösen**.

Du kannst einen einzelnen Baum mit runden Klammern im Format der [Penn Treebank](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf) eingeben, etwa `((S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))`. Beim Kopieren bleiben die Funktionsmarkierungen erhalten und der Editor verwendet eckige Klammern. Er erkennt `WHNP-1` und `(-NONE- *T*-1)` als Paar. Stellst du den ganzen Baum auf eine Analyse mit Kopien um, erhalten die Kopie und ihre Landeposition denselben numerischen Index. Im ursprünglichen Baum bleibt die Penn-Notation erhalten.

**Verbindungen zwischen Blattknoten** sind optionale Zeichenanweisungen. In `[S [NP Kim] [VP [V^0 saw] [NP "the book" ->1]]]` heißen die drei Blätter von links nach rechts `Kim`, `saw` und `the book`. Der Pfeil `->1` zeigt von `the book` zu `Kim`. Mit `<-1` kehrst du die Richtung um, mit `<>1` erhältst du zwei Pfeilspitzen. Nach jedem Blatt ist höchstens eine Anweisung erlaubt, getrennt durch ein Leerzeichen. Die Zählung beginnt bei 1. Das Ziel muss ein anderes Blatt desselben Baums sein. Manuelle Verbindungen haben Vorrang und begründen keine syntaktische Bewegung. Blende die Bewegungspfeile vor dem Kopieren aus, um die Anweisungen wegzulassen. Beim Kopieren werden die Indizes nur anhand sichtbarer Blätter neu berechnet.

### Bewegungspfeile lesen {#怎样读移位箭头}

Die folgenden Regeln erläutern die Lehrbeispiele der Voreinstellungen. Der Editor verbindet Positionen anhand der im Baum markierten Struktur. Daraus allein lassen sich weder die Bedeutung noch Inselbeschränkungen oder ausgelassene Ableitungsschritte überprüfen.

- **Landeposition.** Zu jedem Index muss es genau eine eindeutig bestimmbare höhere Konstituente geben. Sie muss die tiefere Position [c-kommandieren](https://gawron.sdsu.edu/syntax/lectures/lec3.htm), ohne sie zu enthalten. Der Editor geht von der höheren Konstituente bis zum ersten verzweigenden Knoten nach oben und sucht die Lücke in einem anderen Zweig. Eine Folge von Knoten mit jeweils nur einem Kind zählt als eine Position. Wiederholte Indizes, Nummern im Layout oder Koreferenz mit `PRO` oder `pro` allein erzeugen keinen Pfeil. [Die 11. Syntaxvorlesung des MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/652fd9df69a4c84a71863b89118daaca_MIT24_902F15_Class11.pdf) behandelt PRO in Kontrollkonstruktionen.
- **Phrasen und Köpfe.** In automatisch analysierten W-Fragen ist die [gesamte Phrase](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/c8a77ae46237e0acaa426a2e1cb5e61a_MIT24_902F15_Class4.pdf#page=20) die Landeposition. Besteht die Phrase nur aus `who` und ist ein `WHNP`-Knoten vorhanden, trägt `WHNP` den Index. Die X′-Analyse von `What are you doing?` enthält zwei Ketten. Die Objektspur `t₁` verweist auf die `NP₁`, die `What` enthält. Das Hilfsverb bewegt sich von `t₂` unter `V` über `t₂` unter `T` zu `are₂` unter `C`. Die GB-Voreinstellung verwendet `I`. Eine ausdrücklich als Kopf markierte Leerstelle kann keine Zwischenposition für eine Nominalphrase sein.
- **W-Subjekte im Passiv.** Bei der automatischen Analyse von `Who has been invited?` bewegt sich das Patiens aus der Position nach `invited` zuerst in die Subjektposition (A-Bewegung), dann in die W-Position am Satzanfang (A′-Bewegung). Beide Schritte haben denselben Index. In `Who was talked to?` liegt die Ausgangsposition hinter der Präposition `to`. `Who has sung?` steht im aktiven Present Perfect. Ein Partizip allein belegt also keine Objektlücke. Bei handgeschriebenen Bäumen verbindet der Editor nur die markierten Positionen. Siehe [SDSU zu W-Bewegung und Passiv](https://gawron.sdsu.edu/syntax/course_core/final11/wh_movement.pdf#page=7).
- **Sukzessive Bewegung und Extraktion aus koordinierten Strukturen.** Die Kette folgt der Hierarchie des Baums. Wird ein Zwischenschritt ausgeblendet, führt der Pfeil zur nächsten sichtbaren Position. Für Lücken auf derselben Ebene nimmt der Editor keine Reihenfolge an. Der Wortlaut tieferer Kopien muss dem der höheren Konstituente entsprechen. Ein Beispiel für die [Extraktion aus allen Konjunkten](https://users.metu.edu.tr/home102/martina/wwwhome/NELS_2017_handout_15.10.2017_final_NF.pdf#page=3) ist `What did John buy and Mary sell?`. Die Lücken hinter `buy` und `sell` verweisen beide auf die Phrase mit `What`. Hat jeder Teilsatz seine eigene W-Phrase, entstehen getrennte Ketten.
- **Getrennte Ketten.** Im Konstituentenbaum von `The book I read was written by Mary` entspricht die Lücke nach `read` dem Bezugswort mit Artikel, `The book`, das der Relativsatz näher bestimmt. Die Lücke nach `written` entspricht dem gesamten Subjekt `The book I read`. Eigene Indizes unterscheiden die beiden Beziehungen. Die vereinfachte Analyse verbindet den Bezugsausdruck direkt mit der Lücke im Relativsatz und fügt keinen leeren Operator ein. [Die 8. Syntaxvorlesung des MIT](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2015/f0dfb029367851998eda3baf1ca42127_MIT24_902F15_Class8.pdf#page=10) behandelt A-Bewegung im Passiv.

### Lesarten vergleichen {#比较读法}

Bei der Analyse englischer Sätze kann der Editor auf den Hauptsatz, Teilsatzgrenzen oder den Umfang einer Koordination hinweisen. Prüfe diese Stellen zuerst, wenn zwei lokale Dependenzparser unterschiedliche Hauptprädikate bestimmen oder mehrere Nebensätze ineinander verschachtelt sind. Der Hinweis enthält keine Genauigkeitsangabe. Auch ohne Hinweis sind Fehler möglich.

Findet der lokale Parser mehrere Lesarten, zeigt **Variante** neben dem Titel die aktuelle an. Öffne die Liste, um Anbindungen, Wortarten oder Wortbildungen zu vergleichen. Bei einem erzeugten englischen Syntaxbaum öffnet **Lesarten vergleichen** neben der Eingabe dieselbe Liste. Sind mehrere Lesarten plausibel, hebt der Editor die Unterschiede hervor. Du kannst jede Variante einzeln ansehen und bearbeiten. Suche und Wechsel erfordern keine KI-Anfrage.

In `I saw the man with a telescope.` kann sich `with a telescope` auf `saw` oder `man` beziehen. Wähle im X′-Baum `PP←V'` oder `PP←N'`, um die jeweilige Struktur zu sehen. In `I met the sister of the teacher who lives nearby.` kann sich `who lives nearby` auf `sister` oder `teacher` beziehen. Welche Alternativen verfügbar sind, hängt von der lokalen Analyse und dem Wörterbuch ab. Jede ändert einen Aspekt der Analyse. Die Liste umfasst einschließlich der bevorzugten Lesart bis zu sechs Varianten. Explizite Strukturen wie geklammerte Bäume behalten ihre Hierarchie.

Auch Wahrnehmungsverben können zwei Lesarten zulassen. Analysiere `I saw the bus stop.` mit den lokalen Regeln. Unter **Variante** bedeutet `NP` „Ich sah die Bushaltestelle“ und `NP + VB` „Ich sah, wie der Bus anhielt“. Im Dependenzbaum ist das Objekt der ersten Lesart `stop`, das der zweiten `bus`. In der zweiten Lesart ist `stop` ein [offenes satzwertiges Komplement](https://universaldependencies.org/en/dep/xcomp.html).

## Ein Wort analysieren {#分析单词}

Beim ersten Öffnen von **Morphologiebaum** zeigen Eingabefeld und Baum `ungrammatically`. Verfolge die Bildung von der Wurzel bis zum ganzen Wort entlang der Kette `grammar` → `grammatical` → `ungrammatical` → `ungrammatically`. Lässt du nach dem Leeren alles unverändert, erscheint beim nächsten Öffnen in beiden Modi wieder das Beispiel. Beginnst du am leeren Baum einen neuen Chat, bleiben der Baum und der Chat erhalten.

Wähle die Sprache unter **Theorie → Analysesprache** und gib ein Wort ein. Die folgenden Abschnitte zeigen für jede Sprache Beispiele zum Ausprobieren und erläutern den Analyseumfang.

- [Englisch](#英语形态覆盖) · [Französisch](#法语形态覆盖) · [Italienisch, Spanisch, Portugiesisch](#意大利语西班牙语葡萄牙语形态覆盖)
- [Deutsch, Russisch, Polnisch, Ungarisch, Finnisch](#德语俄语波兰语匈牙利语芬兰语形态覆盖) · [Indonesisch und Malaiisch](#印尼语和马来语形态覆盖) · [Türkisch](#土耳其语形态覆盖)
- [Chinesisch, Japanisch, Koreanisch, Tagalog, Suaheli, Hindi, Tamil, Persisch, Urdu, Arabisch, Hebräisch, Vietnamesisch, Thailändisch](#其他十三种语言的形态覆盖)

Gib ein anderes Wort ein und drücke die Eingabetaste, um das Beispiel zu wechseln. Bei `unlockable` bedeutet `un- [lock -able]` „nicht abschließbar“ und `[un- lock] -able` „aufschließbar“. Wechsle mit **Variante** zwischen den Analysen. Änderungen bleiben für jede Analyse getrennt erhalten. Die [Vorlesungsunterlagen der University of Pennsylvania](https://babel.ling.upenn.edu/courses/Fall_2005/ling001/morphology.html) erklären die beiden Abfolgen der Affigierung.

| Bekannte Angaben | Eingabe | Ergebnis im Editor |
| --- | --- | --- |
| Wortform | `governmental` | Zeigt die Schritte `govern` (V) → `government` (N) → `governmental` (Adj). |
| Morphemgrenzen | `govern + ment + al`, `happy + -ness` | Der Editor sucht nach unterstützten Wortbildungsschritten. Sind nur die Grenzen bekannt, zeigt er die Teile nebeneinander. Prüfe dann die Hierarchie. |
| Reihenfolge der Wortbildung | `govern → government → governmental` | Erstellt die Zwischenstufen in der angegebenen Reihenfolge. Auch `->` ist möglich. Prüfe die von dir angegebenen Schritte. |
| Bekannte Hierarchie oder eigene Vorlage | `[blackboards [blackboard black board] -s]` | Behält die Reihenfolge der Zweige bei. |
| Manueller Aufbau | `X` im leeren Baum bearbeiten | Füge im Knotenmenü schrittweise Kindknoten hinzu. Speichere bei Bedarf zuerst den Entwurf. **Leeren** öffnet einen eigenen leeren Baum. Mit **Rückgängig** holst du den vorherigen Baum samt Chat zurück, solange du den Editor noch nicht verlassen hast. |

Ziehe einen Knoten, um seinen übergeordneten Knoten zu ändern. Verschiebe ihn mit den Schaltflächen nach links oder rechts, um die Reihenfolge der Geschwisterknoten anzupassen. Doppelklicke auf einen Knoten, um seine Beschriftung zu bearbeiten. Der Editor stellt den aktuellen Entwurf automatisch wieder her. Wähle vor dem Wortwechsel **Speichern** und benenne den Baum, um ihn später im Verlauf zu öffnen. Für Änderungen an Wortarten, Merkmalen oder besonderen Beziehungen kannst du den Assistenten beauftragen oder die exportierte JSON-Datei bearbeiten und erneut importieren.

## Englische Morphologie {#英语形态覆盖}

Gib `unpredictability` ein und verfolge die Bildung von der Wurzel bis zum ganzen Wort entlang der Kette `predict` (V) → `predictable` (Adj) → `unpredictable` (Adj) → `unpredictability` (N). Du kannst jeden Schritt einzeln bearbeiten. Die Eingabe `un + predict + able + ity` ergibt denselben Baum.

Die lokale Analyse folgt den Wörterbuchverweisen zurück zur Basis. Wortarten, Schreibänderungen und die Abfolge der Affixe bestimmen den Baum. Die Breitensuche beruht auf [Crosstem](https://github.com/droidmaximus/crosstem). Die Daten stammen aus MorphyNet, Open English WordNet und den englischen Trainingsdaten von SIGMORPHON. [Quellen, Lizenzen und Anleitung zum Neuaufbau](../../../public/licenses/english-morphology/README.md)

Der Editor zeigt bis zu 6 Analysen pro Wort. Prüfe Wortart und Hierarchie anhand des Kontexts. So lässt sich `teachers'` als Plural mit nachfolgendem Possessivmarker analysieren. Für `'s` allein gibt es weitere Lesarten. Ist nur der Wörterbucheintrag oder die Wortart belegt, bleibt das Wort ungeteilt. Der Editor weist auf die unzureichende Beleglage hin und stuft das Wort nicht automatisch als freie Wurzel ein. Die automatischen Analysen hängen von den verfügbaren Basen und Regeln ab.

| Typ | Lokale Analyse und Vorschläge | Informationen ergänzen oder manuell darstellen |
| --- | --- | --- |
| Einfache Wörter und Wurzeln | Freie Wurzeln wie `cat` und [gebundene Elemente](https://faculty.washington.edu/ogihara/L400/morphology1.pdf#page=11) in `cranberry`. | Unbekannte Wörter können als einzelner Knoten stehen bleiben. Ohne Belege werden weder die Herkunft noch die Bedeutung eines gebundenen Elements erschlossen. |
| Derivation und Schreibung | `governmental` und `unhappiness` zeigen [mehrstufige Derivation](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-8-how-to-draw-morphological-trees/) und [Beschränkungen der Wortart](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/5-5-derivational-morphology/). Die [Oberflächenform](https://pressbooks.pub/essentialsoflinguistics2cl/chapter/5-2-types-of-morphology-affixes-and-beyond/) von `happy` lautet `happi-`. Bei `impossible` ist `in- → im-` vermerkt. | Ergänze bei neuen Wörtern, eigenen Affixen und mehrdeutigen Formen Wortarten, Segmentierung, Oberflächenformen und weitere Verknüpfungen. |
| Komposition und kombinierte Prozesse | Bei `blackboards` geht die Komposition der Pluralmarkierung voraus. `sunflowerseeds` enthält verschachtelte Komposita. `truckdrivers` verbindet Derivation, Komposition und Flexion. | Verwende Klammern und Verknüpfungen für nicht erfasste Komposita, Koordination, ungewöhnliche Köpfe oder Strukturen mit mehreren Zweigen. |
| Flexion | `walks` kann ein Substantiv im Plural oder ein Verb in der dritten Person Singular Präsens sein. Hinzu kommen einige Tempus-, Partizip-, Aspekt-, Komparativ- und Superlativformen. Manche [Personalpronomen](https://dictionary.cambridge.org/us/grammar/british-grammar/subject-and-object-pronouns) wie `him` können Person, Numerus, Genus und Kasus zugleich ausdrücken. | Unterscheide die Lesarten von `her` und `walked` im Kontext. Mehrere Merkmale sind zugleich möglich. Der Editor setzt kein grammatisches Genus für alle englischen Substantive voraus. |
| Konversion und Nullformen | `bottle` kann ein Substantiv oder ein durch Konversion gebildetes Verb sein. Für `two sheep` gibt es eine Analyse mit [Nullplural](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=3). | Prüfe Wortart oder Numerus. Ergänze bei Bedarf eine unäre Operation oder ein ausdrückliches `∅` von Hand. |
| Reduplikation | Bei der [kontrastiven Reduplikation](https://languagelog.ldc.upenn.edu/myl/llog/SaladSalad.pdf) in `salad-salad` und der [Echoreduplikation](https://lingphil.mit.edu/papers/steriade/steriade1988Sanskrit.pdf#page=6) in `book-shmook` werden das kopierte Material, sein Umfang und seine mögliche Funktion erfasst. | Groß- und Kleinschreibung, Betonung und Kontext können die Lesart beeinflussen. Markiere weitere Bereiche mit `copies` von Hand. |
| Einschub und mögliche Zirkumfigierung | Beim [expressiven Einschub](https://alic.sites.unlv.edu/chapter-12-3-word-formation-by-derivation/) in `fan-damn-tastic` ist die Einfügestelle markiert. [Analysen mit einem Affix um die Basis](https://linguisticapragensia.ff.cuni.cz/wp-content/uploads/sites/12/2018/07/Ales_Klegr_53-70.pdf) wie bei `embolden` sind umstritten und erscheinen als Vorschläge zur Prüfung. | Nur wenige englische Formen sind erfasst. Nutze `inside` und `around` für andere Bereiche und Analysen. Eine allgemein produktive Zirkumfigierung wird für das Englische nicht vorausgesetzt. |
| Unregelmäßige und nichtkonkatenative Morphologie | [Interne Veränderungen und Suppletion](https://cr.middlebury.edu/public/usoltan/intd0112a-s07-html/content/class9_morphology.pdf#page=6) wie `sing → sang`, `mouse → mice` und `go → went` werden durch Operationen und Verknüpfungen zwischen Formen dargestellt. Für einige [unregelmäßige Verben](https://dictionary.cambridge.org/grammar/british-grammar/irregular-verbs) wird zwischen Präteritum und Partizip Perfekt unterschieden, etwa `wrote / written`. | Ergänze Operationen und Verknüpfungen bei anderen internen Veränderungen, diskontinuierlichen Elementen und Zuordnungen von Wurzeln zu Mustern von Hand. Diese englischen Regeln erzeugen keine Formen anderer Sprachen. |
| Kürzung und Wortkreuzung | Bei [Kürzungen und Wortkreuzungen](https://msuweb.montclair.edu/~feldmana/esslli13/HanaFeldmanESSLLI2013-Day1.pdf#page=73) wie `lab`, `smog` und `brunch` werden die Fragmente der Ausgangswörter getrennt erfasst. | Ergänze fehlende Ausgangswörter selbst. Sie werden nicht automatisch zu untergeordneten Knoten des aktuellen Wortes. |

## Französische Morphologie {#法语形态覆盖}

Gib `inutilement` in **Morphologiebaum** ein und drücke **Enter**. Setze das Präfix `in-` vor das Adjektiv `utile` und hänge dann `-ment` an `inutile` an, um ein Adverb zu bilden. Die detaillierte Beschriftung zeigt, wie die Basis der tatsächlichen Schreibung entspricht. Die Analyse läuft auf dem Gerät und ist nach dem Zwischenspeichern der App auch offline verfügbar.

| Eingabe | Prüfbare Ergebnisse |
| --- | --- |
| `impossibilités` | `possible → impossible → impossibilité → impossibilités`. Das Verneinungspräfix wird `im-` geschrieben. Vor `-ité` nimmt `impossible` die Form `impossibil-` an. |
| `malheureusement` | Vergleiche die inneren Strukturen `mal- + heureux` und `malheur + -eux` und prüfe, wo `-ment` ansetzt. |
| `heureuses`, `mangées` | Prüfe die Markierungen für Femininum und Plural bei Adjektiven und Partizipien der Vergangenheit. Eine Verbendung kann mehrere Merkmale ausdrücken. |
| `désengage` | Vergleiche die fünf Lesarten in Indikativ, Subjunktiv und Imperativ. `1SG` und `3SG` stehen für die erste und dritte Person Singular. Die drei Modi sind mit `Ind`, `Sub` und `Imp` gekennzeichnet. |
| `chevaux`, `sommes` | Führe die Formen auf `cheval` bzw. `être` zurück. Ein einzelner Operationsknoten kann eine unregelmäßige Änderung darstellen. |
| `porte-monnaie`, `portefeuille` | Der Editor behält Verb, Substantiv, einen vorhandenen Bindestrich und die Verknüpfungen zwischen den Formen bei. Nur belegte Komposita werden analysiert. |

Bei gleicher Schreibweise im Englischen und Französischen haben ohne Kontext bekannte englische Lesarten Vorrang. Wähle unter **Theorie → Analysesprache** nacheinander **Französisch** und **Englisch**, gib jeweils `internationalisation` ein und vergleiche die Verben der Zwischenstufe `internationaliser` und `internationalise`.

Das [französische Wörterbuch](../../../public/licenses/french-morphology/README.md) stützt sich auf MorphyNet, UniMorph und SIGMORPHON. Häufige Formen können fehlen, einige Ableitungen sind selten oder umstritten. Sind nur Grenzen bekannt, bleibt der Baum flach. Ohne verlässliche Trennung bleibt das Wort ganz. Gib `mal- + heureux + -ment`, `possible → impossible → impossibilité` oder einen geklammerten Baum vor, um den Aufbau festzulegen.

## Morphologie des Italienischen, Spanischen und Portugiesischen {#意大利语西班牙语葡萄牙语形态覆盖}

Gib in **Morphologiebaum** ein Wort ein und drücke **Enter**. Sobald die App beim ersten Onlinebesuch zwischengespeichert wurde, sind alle drei Wörterbücher offline verfügbar. Wähle unter **Theorie → Analysesprache** eine Sprache, um die Analysen auf diese Sprache zu beschränken. Die Sprache der Benutzeroberfläche wird getrennt eingestellt.

| Sprache | Testbare Eingaben | Prüfungsmerkmale |
| --- | --- | --- |
| Italienisch | `inter- + nazione + -ale` | Aus `nazione` entsteht zuerst `nazionale`. Dann kommt `inter-` hinzu. Die Basis erscheint in der Form `nazion`. |
| Italienisch | `sono`, `dimmelo` | Vergleiche die Singular- und Plurallesarten in `Io sono` und `Loro sono`. Suche beim zweiten Beispiel den Imperativ von `dire` und zwei klitische Pronomen. |
| Spanisch | `increíblemente`, `hablábamos` | Prüfe die Ebenen in `creíble → increíble → increíblemente` und die Endung, die erste Person, Plural und Imperfekt verbindet. |
| Spanisch | `dámelo`, `lápices` | Prüfe das Akzentzeichen nach dem Anhängen der Pronomen und den Schreibwechsel im Plural von `lápiz`. |
| Portugiesisch | `corações`, `pães`, `mãos` | Vergleiche die Pluralformen dreier Substantive auf `-ão`. |
| Portugiesisch | `falamos`, `falámos`, `falarmos` | Vergleiche Präsens und Vergangenheit. Unterscheide anhand von `para nós falarmos` und `quando nós falarmos` den persönlichen Infinitiv vom Konjunktiv Futur. |

Die automatische Auswahl bevorzugt eindeutige englische und französische Lesarten. Wähle bei `fui` Spanisch oder Portugiesisch und vergleiche `ser` mit `ir`. In `Yo fui a Madrid` und `Eu fui ao Brasil` geht es um eine Bewegung zu einem Ziel. Beide verwenden Formen von `ir`. Bei einem einzelnen Wort lässt sich die Sprache nicht immer eindeutig bestimmen. Die Wörterbücher erfassen unregelmäßige Formen, regionale Varianten, Komposita und Klitika nur teilweise. Gib bei Bedarf die Bildungsschritte vor oder bearbeite die Knoten. [Quellen und Neuaufbau der Wörterbücher](../../../public/licenses/romance-morphology/README.md)

## Morphologie des Deutschen, Russischen, Polnischen, Ungarischen und Finnischen {#德语俄语波兰语匈牙利语芬兰语形态覆盖}

Wähle unter **Theorie → Analysesprache** eine Sprache und gib ein Wort ins Ausgangstextfeld ein. Klappe einen Knoten auf, um Schreibung und grammatische Merkmale der Basis auf dieser Ebene zu sehen. Wähle bei mehreren Analysen unter **Variante** die zum Kontext passende aus.

| Sprache | Eingabe möglich | Beobachtungsschwerpunkte |
| --- | --- | --- |
| Deutsch | `Häusern`, `Arbeitszimmer`, `aufgestanden` | Vergleiche den Umlaut und die Endung des Dativs Plural in `Haus → Häuser → Häusern`. Das Fugenelement `-s-` erscheint im Kompositum gesondert. Beide Teile der Partizipmarkierung `ge-…-en` gehören zum selben Verb. |
| Russisch | `читательницами`, `книги`, `учусь`, `водопровод` | Verfolge die Ableitung vor der Endung des Instrumentals Plural. Vergleiche bei `книги` Genitiv Singular und Nominativ Plural. Das Reflexivsuffix `-ся` kann als `-сь` erscheinen. Bei `водопровод` verbindet der Vokal `-о-` zwei Stämme. |
| Polnisch | `książkami`, `czytającymi`, `napisałbym`, `najpiękniejszy` | Vergleiche den Instrumental Plural bei Nomen und Partizipien. Prüfe auch den Vergangenheitsstamm mit Konditionalmarkierung und das Superlativpräfix vor dem Komparativ. |
| Ungarisch | `barátságtalanságban`, `házainkban`, `könyvekkel` | Betrachte die Ableitungsschritte, die Kasusendungen nach den Possessivmarkern und die Konsonantenassimilation bei `-vel`. |
| Finnisch | `taloissammekin`, `kädessäni` | Lies von innen nach außen die Markierungen für Plural, Kasus und Besitz sowie das Klitikon ab. Vergleiche `käsi` und `käde-`. |

Die Einzelwörter `Kinder`, `domami` und `on` haben auch englische oder italienische Einträge. Die Automatik behält diese Lesarten bei. Wähle für die Beispiele der Reihe nach Deutsch, Polnisch und Finnisch. Unbekannte Wörter, seltene Komposita und Homographe können ungeteilt bleiben oder mehrere Zerlegungen zulassen. Lege Grenzen mit `Haus + -er + -n`, `talo + -i + -ssa + -mme + -kin` oder den Bildungsschritten fest. [Quellen und Neuaufbau der Wörterbücher](../../../public/licenses/paradigm-morphology/README.md)

## Morphologie des Indonesischen und Malaiischen {#印尼语和马来语形态覆盖}

Wähle unter **Theorie → Analysesprache** Indonesisch oder Malaiisch. Beide Sprachen teilen viele Formen. Bei `membaca` allein ist die Zuordnung unsicher. Die Automatik berücksichtigt den eingegebenen Kontext. Eine manuelle Wahl hat Vorrang. Fehlen ausreichende Wörterbuchbelege, bleibt das Wort ganz.

| Eingabe | Worauf du im Morphologiebaum achten kannst |
| --- | --- |
| `menulis`, `menyapu` | Die Basen sind `tulis` und `sapu`. Klappe die Knoten auf und vergleiche die Schreibweisen von `meN-` und die Veränderungen des jeweiligen Anlauts. Probiere `meN- + sapu` oder `meny- + sapu` aus. |
| `membacakan`, `dibacakan` | Bilde zuerst `bacakan`. Vergleiche dann die Präfixe für Aktiv und Passiv. Du kannst auch `baca → bacakan → membacakan` eingeben. |
| `kebaikan`, `pembacaan` | Beide Teile treten an dieselbe Basis. Probiere `ke- + baik + -an` oder `peN- + baca + -an` aus. |
| `buku-buku`, `lelaki`, `tetamu` | Vergleiche vollständige und partielle Reduplikation. Prüfe, auf welche Basis sich die Kopie bezieht. Wähle für das letzte Beispiel Malaiisch. |
| `buku-bukunya`, `mereka` | Wechsle zwischen den Lesarten. Vergleiche `-nya` als Possessivmarker und als Determinierer. Beim zweiten Wort kannst du die Analyse als Pronomen mit der als Verb vergleichen. |
| Indonesisch `bersepeda`, `kesehatan`, Malaiisch `berbasikal`, `kesihatan` | Prüfe für jede Sprache die Basis und die Schreibweise. Auch Formen, die in einem bestimmten Wörterbuch fehlen, können korrekt sein. |

Die lokalen Wörterbücher verwenden vorwiegend die lateinische Standardschreibung. Umgangssprache, Dialektformen, Ausdrücke mit Leerzeichen und einzelne unregelmäßige Formen können fehlen. [Quellen, Erstellung und Grenzen](../../../public/licenses/malindo-morphology/README.md)

## Türkische Morphologie {#土耳其语形态覆盖}

Wähle unter **Theorie → Analysesprache** Türkisch. Die Automatik behält vorhandene Wörterbuchtreffer anderer Sprachen bei. Besonders bei kurzen Wörtern und Homographen hilft die manuelle Wahl. Gib das ganze Wort ein und drücke **Enter**. Wechsle die Lesart und vergleiche in den Morphologiehinweisen die Basis mit ihrer Schreibung auf der nächsten Ebene.

| Selbst ausprobieren | Beobachtbare Strukturen |
| --- | --- |
| `işlevlerimizden` | `işlev + ler + imiz + den`. Auf das Pluralsuffix folgen das Possessivsuffix der ersten Person Plural und die Ablativendung. |
| `kitabım`, `kitap + -ım` | Die Wurzel bleibt `kitap`. Vor einem Vokal tritt der Stamm in der Form `kitab` auf. |
| `evleri` | Vergleiche den Akkusativ Plural mit den Possessivformen. Gib `Onların evleri güzel.` als Kontext ein, um die Reihenfolge der Lesarten zu beeinflussen. |
| `gidiyorduk`, `geleceğim` | Prüfe die Reihenfolge von Verlaufsform, Vergangenheit und Person. Achte auch darauf, wie sich die Schreibung des Futursuffixes vor der Personenendung ändert. |
| `gelemeyebilirsiniz` | `gel + eme + yebil + ir + siniz`. Vergleiche die Bedeutungsstufen „nicht kommen können“ und „möglicherweise nicht kommen können“. |
| `İstanbul’da`, `Türkiye'nin` | Behalte die Groß- und Kleinschreibung und den Apostroph bei. Bei Formen mit Apostroph muss der Eigenname im Wörterbuch stehen. |

Gib Morphemgrenzen, Wortbildungsschritte oder einen geklammerten Baum ein, um die Analyse zu verfeinern. Eine einfache Texteingabe gilt als ein Wort. Getrennt geschriebene Fragepartikeln, ganze Sätze, unbekannte Wurzeln und manche unregelmäßigen Formen können manuelle Anpassungen erfordern. Ohne vollständige Übereinstimmung bleibt das Wort ungeteilt.

## Morphologie in 13 weiteren Sprachen {#其他十三种语言的形态覆盖}

Wähle unter **Theorie → Analysesprache** eine Sprache, gib ein Wort ein und drücke **Enter**. Kurze Formen kommen mitunter in mehreren Sprachen vor. Gib Sprache, Wortart und einen Kontext mit dem Wort an. Vergleiche dann bis zu sechs Analysen gleichzeitig.

| Sprache | Beispiele zum Ausprobieren | Worauf du achten kannst |
| --- | --- | --- |
| Tagalog | `lumiliban` | Bestimme die Basis `liban`, die Kopie der ersten Silbe und die Position des Infixes `um`. |
| Suaheli | `amefua`, `nitakuona`, `vitabu` | Prüfe beim ersten Verb Subjekt und Aspekt, beim zweiten Futur und Objektmarker. Beim Nomen sind Klasse und Numerus getrennt markiert. |
| Chinesisch | `对接点`, `買賣`, `学生们`, `人人` | Vergleiche der Reihe nach Aufbau des Kompositums, Koordination, Plural und Reduplikation. Manche Lehnwörter bleiben ungeteilt. |
| Japanisch | `会わない`, `食べさせられました` | Prüfe Grundform, Stammwechsel, Kausativ, Passiv, Höflichkeit und Tempus. Wähle bei reinen Kanji-Eingaben Japanisch von Hand. |
| Koreanisch | `무너졌다`, `읽으셨다` | Vergleiche Wörterbuchform, Kontraktion, Honorativ, Vergangenheit und Satzendungen. |
| Hindi | `किताबों`, `चलती` | Eine Nominalendung markiert Plural und Obliquus zugleich. Das Verb zeigt habituellen Aspekt und feminine Kongruenz. Auch Adjektivkongruenz und einige Futurformen sind erfasst. |
| Tamil | `மரங்களில்` | Der Plural steht vor dem Kasusmarker. Stämme und Vokalzeichen werden anhand der Schreibung rekonstruiert. |
| Persisch | `کتاب‌ها`, `نمی‌رفتم`, `کتاب‌هایم` | Der Zero Width Non-Joiner (ZWNJ) bleibt im Original erhalten. Vergleiche Plural, verneinte Vergangenheit und Besitz. Präsens- und Vergangenheitsstämme werden unterschieden. |
| Urdu | `کتابوں`, `کتابیں` | Vergleiche Obliquus und direkten Kasus im Plural und prüfe das Genus. Wähle bei mehrdeutiger Schreibung Urdu von Hand. |
| Arabisch | `كتب`, `كَتَبَ`, `كُتِبَ`, `كُتُب` | Vergleiche Wurzel und Muster im modernen Hocharabisch. Kurze Vokalzeichen können Lesarten ausschließen. |
| Hebräisch | `אבדה`, `אָבְדָה`, `אֲבֵדָה` | Vergleiche die Lesarten ohne Vokalpunkte mit dem punktierten Verb und Nomen. |
| Vietnamesisch | `máy bay`, `vui vẻ` | Zwischen den Silben erfasster Einträge bleibt ein einzelnes Leerzeichen erhalten. Für die Reduplikation zählen Wörterbucheinträge und bestimmte Tonmuster. |
| Thailändisch | `โรงเรียน`, `เด็กๆ` | Prüfe das Kompositum und den gesamten Bereich, den das Wiederholungszeichen erfasst. |

Die lokale Analyse verarbeitet jeweils einen lexikalischen Eintrag. Leerzeichen in vietnamesischen Wörtern und vor dem thailändischen Wiederholungszeichen sowie der Zero Width Non-Joiner (ZWNJ) im Persischen werden gesondert geprüft. Der Editor zerlegt eingefügte Sätze nicht in Wörter. Bei Wortmustern, Kontraktionen und Lautwandel kann die Form auf einer Ebene von der Wörterbuchform abweichen. Die Knotenhinweise erläutern beide Formen und ihren Zusammenhang. Bei unklarer Beleglage lass das Wort ganz oder gib Morphemgrenzen, Bildungsschritte oder einen Baum in Klammernotation ein. [Wörterbuchquellen und Lizenzen](../../../public/licenses/multilingual-morphology/README.md)

## Eine Theorie wählen und Strukturen vergleichen {#选择理论与对比结构}

Wähle zuerst den Baumtyp. Für Konstituenz, X-bar und BPS gibt es eigene Voreinstellungen. Bei den übrigen vier Typen wechselt die Beschriftung der Schaltfläche neben dem Titel von **Theorie** zu **Fähigkeiten**.

Wähle **X-bar** aus und gib `The girl loves sushi.` ein. Öffne **Theorie**, wähle **DP TP CP** und klappe **Vergleichen** auf. Im Vergleichsbaum besetzt `The` die Position D. `girl` steht in der NP, die als Komplement von D dient. Das Subjekt bildet zusammen mit einer Projektion mit dem Kopf T die TP. An der Wurzel steht die CP.

Beide Vorschauen passen sich dem verfügbaren Platz an. Auf schmalen Bildschirmen steht das Original über dem Vorschlag. Mit dem Kopiersymbol neben der jeweiligen Klammernotation kopierst du die ganze Struktur, ohne sie anzuwenden. Bei mehr als 240 Knoten erscheint nur die kopierbare Klammernotation.

Mit **Zurücksetzen** neben **Voreinstellung** wechselst du zur Standardtheorie des Baumtyps. Für Konstituenz ist das PSG, für X-bar NP TP (CP), für die nackte Phrasenstruktur BPS und für Morphologiebäume Morpheme-based. Analysesprache, Anzeige und gespeicherte Voreinstellungen bleiben erhalten.

Wähle **Auf Baum anwenden**, wenn du fertig bist. Du kannst die Änderung rückgängig machen und wiederholen. Schließt du den Bereich, verfallen noch nicht angewandte Änderungen am Baum.

Wähle **Benutzerdefiniert**, passe die Einstellungen an und gib einen Namen ein. Drücke die Eingabetaste oder wähle **Speichern**, um die neue Voreinstellung unter **Meine Voreinstellungen** abzulegen. Für unterschiedliche Baumtypen kannst du denselben Namen verwenden.

Wähle einen Eintrag unter **Meine Voreinstellungen** und ändere die Theorie, die Analysesprache oder die Anzeige. Unter **Erweitert** speicherst du die Änderungen mit **Voreinstellung aktualisieren** unter demselben Namen. Um das Original zu behalten, gib einen neuen Namen ein und wähle **Speichern unter** oder drücke die Eingabetaste. Wurde die Voreinstellung auf einem anderen Gerät geändert, kannst du deine Änderungen separat speichern oder den Eintrag erneut auswählen, um die neuesten Einstellungen zu laden.

Mit dem Stift im Menü änderst du den Namen. Die Eingabetaste speichert, Esc bricht ab. Zum Löschen wählst du den Papierkorb und danach den roten Papierkorb in derselben Zeile. Das Kreuz bricht den Vorgang ab. Die Struktur bereits erstellter Bäume bleibt erhalten.

Bei aktivierter GitHub-Synchronisierung werden Syntax- und Morphologievorlagen mit den Lerndaten des jeweiligen Profils synchronisiert. Das gilt für Namen, Analysesprachen, Theorien und Anzeigeoptionen sowie für Umbenennungen und Löschungen. Eine Offline-Umbenennung auf einem anderen Gerät stellt eine gelöschte Vorlage nicht wieder her. Frühere Kopien können im GitHub-Verlauf verbleiben. Aktivierte Skills und eigene Anweisungen werden lokal gespeichert.

### Syntaktische Analyse {#句法分析}

| Baumtyp | Voreinstellung | Analyse |
| --- | --- | --- |
| Konstituenz | NP S | Die Phrasenstrukturgrammatik (PSG) lässt mehrere Verzweigungen zu und bewahrt die Grenzen der Teilsätze. |
| Konstituenz | NP S (CP) | Je nach Satztyp tritt eine CP hinzu, etwa bei eingebetteten Sätzen und Fragen. |
| X-bar | NP TP (CP) | Unterscheidet Köpfe, Zwischenprojektionen und maximale Projektionen. Nominalphrasen sind NP, Sätze TP. |
| X-bar | DP TP (CP) | D ist der Kopf des nominalen Ausdrucks. Auch ein lautlich leeres D ist möglich. |
| X-bar | DP TP CP | Ergänzt die vorige Analyse auch bei passenden Hauptsätzen um eine CP. |
| X-bar | GB NP IP CP | Die Rektions- und Bindungstheorie (GB) verwendet IP, CP, VP-interne Subjekte und Spuren. |
| BPS | BPS | Durch Merge gebildete Knoten erhalten die Bezeichnung ihres Kopfes. X′-Ebenen und unäre Projektionen entfallen. |
| BPS | MP DP vP TP CP | In dieser Analyse des Minimalistischen Programms (MP) tragen Projektionen Kategoriebezeichnungen. Bei Bedarf kommen vP und tiefere Kopien hinzu. |

`(CP)` in einer Voreinstellung bedeutet, dass der Editor nach Satztyp entscheidet. BPS verwendet die Bezeichnung des Kopfes. Nach Änderungen an den erweiterten Syntaxoptionen richtet sich die Kategoriebezeichnung nach den eigenen Einstellungen.

Unter **Erweitert** kannst du DP, leeres D, Satztyp, CP-Bereich, VP-interne Subjekte, vP und Verzweigung einzeln einstellen. Die Kopfrichtung lässt sich global oder nach Phrasenkategorie festlegen. Sie beeinflusst die Analyse der Komplemente und die Position stummer Köpfe, ohne die sichtbare Wortfolge zu ändern. Vollständige X′-Strukturen und BPS verzweigen binär. Ein VP-internes Subjekt benötigt IP oder TP für seine höhere Zielposition. Prüfe bei Konflikten zuerst die markierten Optionen.

Der Editor fügt Projektionen nur bei erkannten Strukturen ein. In `John did not leave.` kann `not` in einer NegP stehen, in `He is happy.` das prädikative Komplement in einer PredP. Auch VoiceP, AspP, ModP, AgrP, NumP, DegP und PossP hängen von der Analyse ab. Prüfe Bedeutung, Valenz und Kontrolle im Kontext. Vergleiche, wer PRO in `John persuaded Mary to leave.` und `John promised Mary to leave.` kontrolliert.

Unter **Bewegung** wählst du Spuren oder Kopien. Eine tiefere Kopie steht in spitzen Klammern und trägt denselben Index wie die höhere Konstituente. Unter **Anzeige** stellst du Indizes, Pfeile, tiefere Kopien, leere Kategorien, unäre und mittlere Projektionen sowie die Schreibweise von X⁰ und Strichen ein. Ausgeblendete Angaben bleiben erhalten und lassen sich wieder einblenden. Jede Voreinstellung zeigt eine mögliche Lehranalyse. Der Assistent kann andere Hypothesen vergleichen. Die lokalen Regeln prüfen berechenbare Bedingungen, können aber die Gültigkeit einer vollständigen Ableitung, semantischen Interpretation oder eines Merkmalsystems nicht beweisen.

### Morphologische Analyse {#形态分析}

**Morpheme-based** behält die einzelnen Stufen der Wortbildung bei. **Distributed Morphology** trennt Wurzeln, für die Hinweise auf die Kategorie vorliegen, von den Elementen, die ihnen eine Kategorie zuweisen. Unter **Erweitert** stehen sechs Ansätze zur Wahl.

| Modell | Worauf du im Baum achten kannst |
| --- | --- |
| Morpheme-based | Wurzeln, Basen, Affixe und ihre Hierarchie. Beim selben Wort können Affixe in unterschiedlicher Reihenfolge hinzutreten. |
| Lexeme-based | Wortbildungsbeziehungen zwischen Lexemen, Wortarten vor und nach der Bildung sowie Flexionsformen. |
| Item and Arrangement | Einheiten mit belegten Grenzen stehen der Reihe nach. Innere Veränderungen und Reduplikation behalten ihre eigene Struktur. |
| Item and Process | Eine Operation an einer Basis und ihr Ergebnis, etwa `mouse → mice`. |
| Word and Paradigm | Die vollständige Wortform, ihr Lexem und die zugehörige Paradigmenstelle. So verbindet `went` das Lexem `GO` mit der Vergangenheit. `?` steht für ein ungeklärtes Merkmal. Weitere Stellen brauchen eigene Belege. |
| Distributed Morphology | Wurzeln, kategorisierende Elemente, funktionale Köpfe und ihre sichtbaren Formen. Der Baum für `teachers` kann √TEACH, v, n und Num zeigen. Für die Einsetzung von Vokabulareinheiten und die Wahl der Allomorphe sind sprachspezifische Belege nötig. |

Wähle zuerst **Analysesprache** und gib die bekannten Bildungsschritte ein. Beispiele sind Türkisch `ev → evler → evlerim`, Indonesisch `buku → buku-buku`, Tagalog `sulat → sumulat` und Arabisch `k-t-b → kataba`. Der Editor erfasst anhand deiner Angaben Affigierung, Kopie, Einschub oder Verzahnung. Diese Schritte dienen als Hinweise für die Analyse. Bei einem ungeteilten Wort startet die Eingabetaste in allen 26 Menüsprachen die lokale Analyse. Auch wenn das Wörterbuch nicht geladen wird, geht das Wort nicht an die KI.

## Den KI-Assistenten im Baumeditor verwenden {#在树内使用-ai-助手}

Öffne den KI-Assistenten über die Sprechblase am Ende der Werkzeugleiste oben rechts auf der Zeichenfläche. Das Symbol verschwindet bei geöffneter Seitenleiste. Schließe sie mit **×** oder Esc, um das Symbol wieder anzuzeigen. Am Computer kannst du die Breite der Leiste durch Ziehen ändern. Beim Wechsel in den Vollbildmodus und zurück bleiben Chat und ungesendeter Text erhalten. Im Vollbild schließt die erste Betätigung von Esc den Assistenten, die zweite beendet den Vollbildmodus.

Über das Stiftsymbol **Neuer Chat** beginnst du ohne bisherigen Kontext. Der frühere Chat bleibt erhalten. Das Uhrsymbol öffnet den **Chatverlauf**, in dem du einen Chat zu diesem Baum fortsetzen kannst. **Assistenteneinstellungen → Unterhaltung leeren** entfernt nur den aktuellen Chat. Wenn du den Verlauf öffnest oder den Chat wechselst, bleibt der Baum unverändert und es geht keine Anfrage an das Modell.

Der Baumeditor, „Schreiben“ und der Begleiter auf „Heute“ verwenden das Modell und den Denkaufwand, die im aktuellen Profil für „Schreiben“ eingestellt sind. Ohne eigene Modellzuweisung gilt das globale Standardmodell. Die Modellquelle wählst du unter [Einstellungen → KI-Assistent](https://lingfern.com/settings/assistant).

- **API** Speichere den Schlüssel. Füge ein Modell aus der Liste oder über seine ID hinzu, bestätige die Auswahl und weise das Modell dem Bereich „Schreiben“ zu.
- **MCP-Server → Externer Agent** Wähle **Einrichtungsprompt kopieren**. Sende die kopierten [Anweisungen](../../../docs/lingfern-agent.en.md) innerhalb von 5 Minuten privat an einen Agenten, der die Adresse serverseitig per HTTP erreicht und weiter auf Aufgaben wartet. Lass die Sitzung geöffnet. Nach der Kopplung wählt Lingfern den Agenten und ein verfügbares Modell automatisch aus. Prüfe vor der ersten Anfrage den Verbindungscode im ursprünglichen Tab. Für die Kopplung über die Website ist keine lokale Installation nötig. Clients, die nur natives MCP unterstützen, können eine [separat autorisierte Verbindung](../../../docs/mcp-clients.md#use-a-native-mcp-connector) verwenden. Bei OAuth erhält der Agent keinen Kopplungscode. Prüfe vor dem Senden den autorisierten Client und das Modell in Lingfern.

Beide Quellen verwenden dieselbe Modellauswahl. Lässt sich der Denkaufwand einstellen, erscheint ein Schieberegler. Unterstützt das Modell den **Schnellmodus**, erscheint eine Blitztaste. Der Schnellmodus ist standardmäßig aus und kann Verbrauch oder Kosten erhöhen. Öffne im Assistentenmenü **MCP-Server**, um externe Informationen abzurufen. Führe Werkzeuge manuell aus oder stelle sie für die nächste Anfrage bereit. Prüfe jedes Mal die Parameter und Ergebnisse. Die Ergebnisse dienen als Referenz und können weder Knoten direkt bearbeiten noch den Analyserahmen ändern.

- Beschreibe die Aufgabe in eigenen Worten. Mit „Warum ist das eine NP?“ bittest du um eine Erklärung, mit „Was würde sich bei einer DP-Analyse ändern?“ um einen Vergleich. Für eine Änderung sage „Verwende diesmal eine DP-Analyse“ oder „Prüfe den Baum und korrigiere Fehler“. Für einen unabhängigen Baum sende den Satz oder die Wortform mit deinen Anforderungen. Prüfe das Ergebnis, denn das Modell kann unausgesprochene Wünsche missverstehen.
- In `[S [NP Birds] [VP sing]]` kannst du die Subjektfunktion kennzeichnen, indem du `NP` in `NP-SBJ` änderst. Für eine DP-Analyse musst du auch die Projektionen ändern. Wenn du nur `NP` in `DP` umbenennst, lehnt die Prüfung die Änderung ab. Der ursprüngliche Baum bleibt erhalten.
- Standardmäßig kann der Assistent den gesamten Baum bearbeiten. Wähle einen Knoten, um Änderungen auf den unter **Gewählter Teilbaum** angezeigten Bereich zu beschränken. Mit einer lokalen Projektion kannst du eine einzelne Konstituente ändern. Klappe in der Antwort **Angewendet** oder **Änderungen** auf, um die Knotenänderungen zu prüfen. Die letzte Änderung kannst du direkt in der zugehörigen Antwort rückgängig machen. Der Editor bietet auch **Rückgängig** und **Wiederholen**.
- Eine einmalige Anweisung gilt nur für die aktuelle Analyse. Du kannst auch sagen „Nutze in diesem gesamten Chat X-bar“ oder „Verwende für diesen Baum ab jetzt IP“. Die Chatpräferenz gilt auf der aktuellen Seite. Die Baumeinstellung bleibt beim Entwurf gespeichert.
- Die **KI-Prüfung** zeigt ausschließlich Befunde und Vorschläge. Wähle einen Knoten aus, um ihn zu finden. Übernimm einzelne Vorschläge oder kombiniere miteinander vereinbare Vorschläge. Bei einer Liste von Alternativen kannst du etwa „die zweite“ oder „keine davon“ sagen. Beim Übernehmen einer anderen Analyse bleiben der ursprüngliche Baum und weitere gültige Alternativen erhalten. Wähle **KI-Korrektur** und sende die Anfrage, um eindeutige Fehler zu beheben. Ein ungültiger Schritt stoppt die gesamte Gruppe von Änderungen.
- In jeder Sprache prüft, korrigiert und bearbeitet der Assistent den Baum anhand des Baumtyps und der Theorie auf der Zeichenfläche. Noch nicht angewandte Analyseeinstellungen gelten erst für einen neuen Baum. Eine eigene Theorie für einen Teilbaum bleibt auf diesen beschränkt. Die Prüfung erfasst auch die innere Struktur von Phrasen, die als Dreiecke eingeklappt sind.
- Ein GB-Baum behält beispielsweise seine IP, auch wenn eine andere Analyse TP verwendet. Ändert sich in einem X′-Baum die Kategorie des Kopfes, müssen auch die Zwischenprojektion und die Phrase angepasst werden. Bei einem Konflikt mit den aktuellen Einstellungen bleibt die Erklärung sichtbar und die Änderung ist gesperrt. Prüfe Vorschläge einzeln, wenn sie zusammen einen Konflikt verursachen.
- Die Fähigkeiten für Syntax und Morphologie umfassen Analyse, Prüfung, Bearbeitung, Erklärung und die Untersuchung von Mehrdeutigkeiten. Hinzu kommen Konstituententests für die Syntax und die Wortbildungsanalyse für die Morphologie. Unter **Theorie → Fähigkeiten** kannst du Aufgaben ein- oder ausschalten und eigene Anweisungen ergänzen. Mit `/` wählst du eine Fähigkeit, mit `@` ein Paket und mit **＋** eines von beiden für diese Anfrage aus. Namen und Anweisungen sind auf Englisch. Die Suche funktioniert auch in der Sprache der Oberfläche. In Schreiben importierte Erweiterungen sind von den Anweisungen des Baumeditors getrennt.
- Wenn ein Baum oder Ausgangstext vorliegt, gib /Mehrdeutigkeit (in der vereinfachten chinesischen Oberfläche `/歧义分析`) ein. Wähle für die Syntax **Structural Ambiguity** oder für die Morphologie **Morphological Ambiguity**. Erst mit der Eingabetaste nach der Auswahl sendest du die Anfrage. Der Assistent erklärt die Lesarten in der Sprache der Oberfläche und lässt den Baum unverändert. Sende die Bearbeitungsfunktion allein, um eindeutige Fehler zu korrigieren. Liegt nur Text vor, kannst du mit der Analysefunktion einen Baum erstellen. Bei Bedarf kannst du die Frage eingrenzen oder die Antwortsprache angeben.
- **Assistenteneinstellungen → Nach Erstellung automatisch prüfen** ist standardmäßig ausgeschaltet und gilt nur für die geöffnete Seite. Wenn du ein Wort, einen Satz oder eine Wortgruppe als einfachen Text manuell absendest und der Baum erstellt wird, folgt eine einmalige Prüfung. Tippen, Ziehen, Moduswechsel und Import lösen sie nicht aus. Automatische und manuelle Prüfungen lassen den Baum unverändert. Hinweise stehen im Chat. Nur geprüfte, gültige Vorschläge lassen sich per Schaltfläche anwenden.
- Wenn du im Chat eine Anfrage sendest, erhält der gewählte API-Anbieter oder externe Agent den Ausgangstext, den aktuellen Baum, die Auswahl, die Analyseeinstellungen, die Aufgabenbeschreibung, offene Entscheidungen und die letzten Nachrichten. Die Auswahl begrenzt die Bearbeitung. Die Analyse kann den gesamten Baum einbeziehen. Bei großen Bäumen haben der ausgewählte Knoten, seine Vorfahren und seine Nachbarn Vorrang. Bei Bedarf kann der Assistent einmal weiteren lokalen Kontext abrufen. Ein Entwurf aus der Zeit vor der Umwandlung wird nicht mitgesendet. Halte Zugangsdaten aus Ausgangstext, Baum und eigenen Anweisungen heraus.
- Der Assistent prüft die Verbindungen im Baum, die Wortform oder Wortfolge, Verweise, die zwingenden Vorgaben der gewählten Theorie und den Entwurfsstand zum Zeitpunkt der Anfrage. Ungültige Daten und eindeutige Konflikte blockieren Änderungen. Kontextfragen, alternative Analysen und Unterschiede in der Notation bleiben zur Prüfung offen. Abgebrochene oder fehlgeschlagene Anfragen, veraltete Antworten und Aktionen außerhalb des zulässigen Bereichs überschreiben deine Arbeit nicht. Bei ungültigen Werkzeugparametern kann der Assistent einmal automatisch eine Korrektur anfordern. Bei einer schreibgeschützten Prüfung kann er auf eine Textantwort desselben Modells zurückgreifen. Prüfe nach einem Verbindungsabbruch oder einer Zeitüberschreitung den aktuellen Stand, bevor du **Erneut versuchen** wählst.

## Speichern, Übertragen und Exportieren {#保存迁移和导出}

- Jedes lokale Profil speichert Entwürfe, Knotenauswahl, Chats und den Bearbeitungsverlauf für jeden Baum getrennt. Nach dem Neuladen kannst du je nach Speicherplatz bis zu 10 Schritte rückgängig machen und 10 wiederholen. Nach dem Neuladen oder erneuten Öffnen des Editors kannst du das Leeren nicht mehr rückgängig machen. Unbenannte Entwürfe und ihre Chats bleiben auf diesem Gerät. Profilsicherungen enthalten keine Chats.
- Wenn ein anderes Fenster den Entwurf ändert, stoppt das automatische Speichern. Exportiere den Baum vor dem Neuladen als JSON und kopiere auch den Text, der noch nicht in den Baum übernommen wurde. Nach der Bestätigung öffnet sich der zuletzt auf diesem Gerät gespeicherte Entwurf.
- Wähle **Speichern** und gib jeder Analyse einen eigenen Namen. Du kannst sie über den Verlauf in der Bibliothek wieder öffnen. Der Verlauf zeigt die 100 jüngsten unterschiedlichen Einträge aus Wörterbuch, Sprachgebrauch, IPA und Bäumen zusammen. Unter `Lesson` und `Lesson.pdf` werden zwei getrennte Einträge gespeichert.
- Wähle im **Nachschlageverlauf** der Bibliothek den Namen, um den Standardbaum zu öffnen. Bei unterschiedlichen Inhalten kannst du unter **Gleichnamige Bäume von anderen Geräten** anhand von Datum und Uhrzeit eine JSON-Datei auswählen und herunterladen. Pro Gerät erscheint höchstens der letzte überprüfbare, nicht gelöschte Stand. Das kann ein älterer Entwurf sein. Beim Löschen des Eintrags werden auch die bis dahin unter diesem Namen synchronisierten Kopien entfernt. Lade vorher die Bäume herunter, die du behalten möchtest.
- Die ZIP-Datei des Profils enthält die benannten Bäume. Bei aktivierter Synchronisierung werden sie mit dem Suchverlauf übertragen. Ein Datenpaket darf einschließlich Metadaten höchstens 250 KiB groß sein. Überschreitet bereits ein Paket mit nur einem Baum diese Grenze, bleibt der gespeicherte Stand auf diesem Gerät. Exportiere wichtige Bäume zusätzlich als JSON.
- Gespeicherte Chats, die sich übertragen lassen, werden mit den Lerndaten synchronisiert. Öffne auf dem anderen Gerät denselben gespeicherten Baum und wähle unter **Chatverlauf** das gewünschte Gespräch. Nur der Text und die Zusammenfassungen der Änderungen werden übertragen. Die Bearbeitungsschritte lassen sich nicht erneut ausführen. Fehlen bei einem älteren Baum die Analysefelder, erkennt der Editor die Sprache automatisch am Text der Blattknoten. Struktur und Knoten bleiben erhalten.
- **Text kopieren** kopiert nur den Baum. Bei Dependenzbäumen steht jeder Eintrag in einer eigenen Zeile. Andere Bäume verwenden beschriftete eckige Klammern. Die automatische Nummerierung für die Anordnung wiederholter Beschriftungen entfällt. Sind Bewegungspfeile eingeschaltet, enthält der Text die gemeinsamen Indizes für Phrasenbewegungen, auch wenn sie auf der Zeichenfläche ausgeblendet sind. Füge einen einzelnen Baum ohne Erläuterungen ein. Verwende JSON, um Struktur, Theorie und Anzeigeeinstellungen zu erhalten.
- Zu lange vorgeschlagene Dateinamen werden beim Export gekürzt und mit einer kurzen Kennung versehen. Du kannst den Namen vor dem Speichern ändern. Der Baum bleibt unverändert.
- Klicke unter **Exportieren** auf die Endung neben dem Dateinamen und wähle **LaTeX**.
- **Baum in eine Arbeit einfügen** — Wähle **Präambel kopieren** und füge den Inhalt vor `\begin{document}` ein. Wähle dann **Baumcode kopieren** und füge den Code an der gewünschten Stelle im Text ein.
- **Baum separat kompilieren** — Wähle **Ganzes Dokument kopieren** und füge den Inhalt in eine leere `.tex`-Datei ein. Mit **Herunterladen** erhältst du denselben Quelltext. Kompiliere die Datei mit XeLaTeX.
- Mit einer vollständigen TeX-Live-Installation lassen sich Bäume in allen 26 Analysesprachen setzen. Wir empfehlen XeLaTeX oder LuaLaTeX. Für pdfLaTeX bettet der Browser einige Schriftzeichen samt durchsuchbarem Text in die Präambel ein. Lade die Datei nach Änderungen an den Beschriftungen erneut herunter oder kopiere beide Teile neu. Falls der Browser den Lesezugriff auf die Zeichenfläche blockiert, verwende XeLaTeX oder LuaLaTeX.

  | Kopierte Umgebung | Präambel der Arbeit |
  | --- | --- |
  | `\begin{forest}` | `\usepackage{forest}` `\useforestlibrary*{linguistics}` |
  | `\begin{dependency}` | `\usepackage{tikz-dependency}` |
  | `\begin{tikzpicture}` | `\usepackage{tikz}` |

- LaTeX übernimmt die aktuellen Anzeigeeinstellungen und die aufgeklappten morphologischen Anmerkungen. Hoch- und Tiefstellungen in Knoten werden als Formatierung behandelt, Sonderzeichen im übrigen Text maskiert. Bei Bewegungspfeilen, mehrstufigen Dependenzbögen oder mehreren Beziehungsnamen an Zweigen erhalten TikZ-Koordinaten die Ebenen und die Richtung der Verbindungen. Auch bei eigenen Einstellungen für Farben, Schriftarten, Schriftgrößen, Ausrichtung, Ebenenabstand, Dreiecke oder Verbindungen zu den Blättern kommt TikZ zum Einsatz. Besonders tiefe oder breite Bäume werden automatisch skaliert.
- Exportiere den Baum als **JSON**, um ihn später weiterzubearbeiten. Füge den Dateiinhalt in das ursprüngliche Eingabefeld ein und drücke Enter. JSON speichert Knoten-IDs, Hierarchie, Wortarten, Anmerkungen, Beziehungen, Analysekonventionen, Theorie und Anzeigeeinstellungen. Nach einer Umwandlung kann die Datei auch den vorherigen Entwurf enthalten. Prüfe ihn vor der Weitergabe. Chats und Schlüssel sind ausgeschlossen. Die Klammernotation erfasst nur Beschriftungen und Hierarchie. Zur Darstellung eignen sich SVG, PNG, WebP, JPEG und PDF. Für große Bäume empfiehlt sich SVG.
- Ein Baum kann bis zu 5.000 Knoten und 1.000 Ebenen haben. Jede Beschriftung darf bis zu 200 Zeichen enthalten. Wenn Quelltext oder Notizen den Kontext des Assistenten oder den Speicherplatz für den lokalen Entwurf überschreiten, exportiere zuerst die JSON-Datei. Der Import ist auf 4.000.000 UTF-16-Codeeinheiten einschließlich Leerzeichen und Zeilenumbrüchen begrenzt. Ist die Datei größer, behalte das Original und kürze lange Notizen in einer Kopie, bevor du sie importierst.

## Theoretische Grundlagen {#理论参考}

Das [X′-Kapitel von Essentials of Linguistics](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/x-bar-theory-introduction/) erklärt Kopf und Projektion. Das [Kapitel über Konstituententests](https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/identifying-phrases-constituency-tests/) zeigt, wie man Grenzen überprüft. Zur DP-Analyse siehe [Abneys Arbeit zur Nominalphrase](https://dspace.mit.edu/bitstream/handle/1721.1/14638/18147826-MIT.pdf#page=3). Die [MIT-Syntaxunterlagen](https://ocw.mit.edu/courses/24-902-language-and-its-structure-ii-syntax-fall-2003/pages/lecture-notes/) behandeln Bewegung, Selektion, Anhebung und Kontrolle. Die [Unterlagen zu Minimalist Inquiries](https://ocw.mit.edu/courses/24-952-advanced-syntax-spring-2007/9f8a608c5dbdebc17fad85a6031e7429_minimalist_hdt.pdf) stellen eine Analyse von Merge und Agree vor.

Einen Vergleich morphologischer Modelle bieten [Hocketts Modelle der grammatischen Beschreibung](https://babel.ucsc.edu/~hank/Hockett.pdf#page=1) und die [Theoriediskussion in „Introducing Morphology“](https://www.cambridge.org/highereducation/books/introducing-morphology/301B4B3CEB4045756E2112603B719426/theoretical-challenges/D15CDE4D340350614F619B5B31D588A2). Zur Distribuierten Morphologie siehe [Embick und Noyer zur Schnittstelle zwischen Syntax und Morphologie](https://academic.oup.com/edited-volume/28175/chapter-abstract/213049359) sowie [Marantz’ Vorlesungsnotizen zu Vokabulareinsetzung und Blockierung](https://web.mit.edu/marantz/Public/StonyBrook/MarantzBlckngHO.pdf).
