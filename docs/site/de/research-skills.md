---
title: "Forschungswerkzeuge für angewandte Linguistik"
description: "Finde die Ausgangsversion der Forschungshilfen im Schreibbereich, die Anpassungen für den Browser, die Prüfschritte und die ursprünglichen Quellen."
---

Diese Browser-Adaption verwendet den [obenliegenden Commit 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). Der obere Material bleibt bei seinen ursprünglichen Bedingungen. Die Lingfern-Lizenz übernimmt keine Neulizenzierung.

Um die Quelle zu reproduzieren, führen Sie `python3 scripts/build_skill_pack.py` in einem sauberen Checkout dieser Commit-Ausgabe aus, dann `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. Die Installer-SHA-256 ist `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- Die 13 Einträge verwenden die Bezeichnungen und Beschreibungen der Fähigkeiten des Installers. Die Anweisungen im Browser ersetzen die lokale Shell-Befehle durch leichte Anweisungen sowie die Angaben aus `scripts/decisions.py` (`TASKS`). Es sollte die bestehende Reihenfolge der Registrierung von Lingfern beibehalten werden, um die gespeicherten FähigkeitsIDs zu bewahren.
- Die Referenzen kombinieren Projektanleitungen mit `AXES`, `CONTRASTS` sowie den Abschnitt- und abgeleiteten Zusammenfassungsprüfungen aus `scripts/writing_rules.py`. Das Modell wendet sie auf den bereitgestellten Text an. Der Browser führt keine Python-Prüfungen durch.
- Die Journal-Dateien stellen die fünf teilweise definierten Regeln in `payload/journals/*.json` dar. Bei der Aktualisierung werden Kategorie, Quelle, Datum, Anwendbarkeit und Prüfstatus jeder Regel beizubehalten. Ein Screenshot kann keine aktuelle Konformität nachweisen.
