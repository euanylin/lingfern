---
title: "Origine des outils de recherche en linguistique appliquée"
description: "Retrouvez la version d’origine des compétences de recherche intégrées à Rédaction, leur adaptation au navigateur, les étapes de vérification et les crédits."
---

Cette adaptation pour navigateur utilise le code de Euan [upstream commit 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). Le code source original est conservé dans son état original. La licence Lingfern ne le renouvelle pas.

Pour reproduire la source, exécutez `python3 scripts/build_skill_pack.py` dans un checkout propre de ce commit, puis `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. L'hash SHA-256 de l'installateur est `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- Les entrées 13 utilisent les noms et descriptions des compétences de l'installeur. Les instructions pour le navigateur remplaient les commandes de shell locaux par des instructions de tâche et les dimensions de revue provenant de `scripts/decisions.py` (`TASKS`). Gardez l'ordre de registration Lingfern existant pour préserver les IDs de compétences enregistrés.
- Les références combinent des conseils de projet avec `AXES`, `CONTRASTS` et les vérifications de section et d'abstracts provenant de `scripts/writing_rules.py`. Le modèle les applique au texte fourni. Le navigateur ne réalise pas de vérifications en Python.
- Les fichiers de journal représentent les cinq ensembles de règles partiels de `payload/journals/*.json`. Conservez, lors de la mise à jour, la catégorie, la source, la date, la portée et l'état de vérification de chaque règle. Un instantané ne peut pas établir la conformité actuelle.
