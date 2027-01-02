---
title: "Vérification des versions et reprise après incident"
description: "Vérifiez les autorisations et la version candidate, consignez le déploiement et la synchronisation du code, puis définissez le périmètre de reprise."
---

Utilisez cette procédure pour une publication autorisée ou pour restaurer le site en production. Vérifiez le code en production et l’état du déploiement. [Configuration locale et vérifications](../../../docs/development.md)

## Périmètre de validation {#acceptance-boundaries}

Ne réutilisez les résultats validés que si le code, la configuration et le comportement testés n’ont pas changé. La validation ordinaire du site comprend des tests locaux de non-régression de l’accessibilité et de l’adaptation de la mise en page aux écrans. Une grille distincte pour les appareils physiques, les opérateurs télécoms ou la relecture n’est requise que si le responsable du projet le demande.

Vérifiez l’authentification réelle et la synchronisation entre appareils à l’aide d’un compte et d’un dépôt de test autorisés. Testez l’isolation des comptes, les modifications simultanées hors ligne, les nouvelles tentatives et la suppression. Utilisez des partages de test de courte durée pour vérifier l’expiration, la découverte et la révocation via MCP, ainsi que le rejet des jetons Bearer non valides. Une observation prolongée jusqu’à l’expiration normale, la récupération après perte de clé et les performances du réseau à l’échelle nationale nécessitent des mesures distinctes.

Les audits pédagogiques et les vérifications des sources confirment la prise en charge des seules combinaisons de tâches et de sources examinées. Présentez séparément les performances observées lors des exercices, le niveau de compétence et les résultats d’apprentissage. [Matrice de couverture pédagogique](../../../docs/teaching-coverage-matrix.md)

Choisissez les [vérifications locales](../../../docs/development.md#checks) adaptées aux fonctions concernées. Selon le cas, testez les échecs de transaction et d’importation, les conflits, la suppression et la réexécution d’événements, l’isolation des comptes, l’expiration et la révocation des autorisations, ainsi que la récupération après une mise à jour hors ligne. Consignez séparément les résultats des simulations et ceux des essais avec le fournisseur réel.

## Autorisation et ordre des opérations {#authorization-and-order}

La demande de publication du site autorise les opérations suivantes dans cet ordre. Effectuez les contrôles locaux nécessaires, déployez directement sur Cloudflare et vérifiez le résultat. Synchronisez ensuite le même code source avec GitHub sans déclencher GitHub CI. N’appliquez la dérogation limitée au contrôle de la branche main qu’en cas de besoin. Utilisez la prévisualisation locale pour la préparation et les vérifications locales.

Si les seules modifications concernent la documentation exclue de la compilation et des ressources distribuées par le site, utilisez les [tests du dépôt](../../../tests/repository.test.mjs). La publication du seul code source nécessite une autorisation distincte. La dérogation au contrôle de la branche main ci-dessous se limite à la procédure vérifiée de publication du site.

Les paramètres génèrent des [instructions de connexion](../../../src/app/api/agentPrompt.ts) selon les méthodes disponibles. La compilation extrait le connecteur HTTP des clients hébergés du [guide de l’agent](../../../docs/lingfern-agent.en.md). [À propos, ses crédits et les descriptions des pages traduites](../../../docs/development.md#guides-and-about) sont également inclus sur le site, ainsi que les avis situés sous `public/`.

Laissez les workflows Checks et Deploy désactivés sur GitHub. Conservez leurs [mécanismes de vérification](../../../tests/ci-verification.test.mjs) et limitez les droits des secrets au strict nécessaire. Toute activation, exécution ou relance exige l’autorisation explicite du responsable du projet. Ajoutez `[skip ci]` au message de commit par précaution.

Obtenez une autorisation explicite distincte avant toute modification des ressources, du compte ou du domaine, migration incompatible, rotation de secrets, restauration des données de production, action destructive ou dérogation plus large aux protections. Une publication ordinaire conserve le compte, le Worker, le domaine, les liaisons et les secrets actuels. Ne demandez jamais la valeur d’un secret dans la conversation.

## 1. Préparer le code source exact {#1-prepare-the-exact-source}

1. Vérifiez la copie de travail, le dernier commit de la branche distante, les protections de branche et l’état de Cloudflare. Conservez les modifications non validées et l’historique Git. N’utilisez ni reset, ni clean, ni force-push. Sauf dispense explicite du responsable du projet, appliquez la [procédure de sauvegarde](../../../docs/project-backups.md) avant les modifications et avant la livraison.
2. Sur le code stabilisé, terminez les [vérifications locales](../../../docs/development.md#checks) applicables.
3. Vérifiez les fichiers dont l’exportation est permise dans `scripts/release-files.mjs`. La commande `npm run release:files -- --check` vérifie les sources autorisées sans les copier. Si la publication nécessite un export, indiquez un nouveau chemin absolu. Utilisez l’inventaire établi par le script à partir du code vérifié.
4. Consignez les empreintes du code source, de la configuration et des migrations, les versions de Node et du fichier de verrouillage, le catalogue des ressources, les options de compilation ainsi que la taille et le SHA de chaque fichier publié. Excluez les originaux et justificatifs privés, les identifiants, les profils réels, les données du navigateur, les sauvegardes, les dépendances et les résultats de diagnostic. Conservez les mentions de tiers et respectez les restrictions de publication propres à chaque source. Les sources inchangées ne nécessitent pas de nouvel audit général des droits.
5. Pour publier le site, compilez une seule fois le code vérifié. Exécutez `npm run check:dist`, `npm run deploy:check` et `npm run test:worker -- --isolated` sur le résultat. Si les fichiers d’entrée et de sortie n’ont pas changé, réutilisez les résultats des [vérifications locales](../../../docs/development.md#checks). La simulation du déploiement vérifie la création des lots de fichiers. Les étapes de validation en préproduction et en production sont décrites ci-dessous.

## 2. Préserver la configuration de production {#2-preserve-production-configuration}

Comparez la [configuration du Worker](../../../wrangler.jsonc) aux [contrôles de publication](../../../scripts/release-config.mjs) et aux [tests d’isolation locale](../../../tests/repository.test.mjs). La [configuration de l’identité](../../../worker/identity-setup.md) couvre les URL de rappel, les autorisations et la gestion des clés.

Lors d’une publication ordinaire, ne relancez pas les migrations déjà appliquées et n’exportez aucune donnée privée de production. Si les composants concernés changent, vérifiez les besoins de migration et de restauration. Le retour à un code antérieur n’annule pas les changements de D1 ou de clés.

## 3. Déployer et vérifier {#3-deploy-and-verify}

En local, utilisez la session Cloudflare existante et appelez les [fonctions de déploiement protégées](../../../scripts/deploy-verified.mjs) avec des opérations Wrangler authentifiées. Le point d’entrée en ligne de commande et `npm run deploy` exigent un environnement GitHub Actions protégé. [Tests de préproduction, de mise en production et de retour arrière](../../../tests/deployment.test.mjs)

1. Consignez le déploiement et la configuration en place. Passez à `capturePublicEntry` l’identifiant de la version active du Worker. Pour `/today`, `X-Lingfern-Version` doit correspondre à cet identifiant. Les réponses de `/today` et `/sw.js` doivent avoir un corps non vide. Conservez leur taille en octets et leur empreinte pour les vérifier lors de la restauration.
2. Comparez le site en préproduction et le site mis en production aux mêmes fichiers de compilation vérifiés et figés. Avant d’accepter le résultat, vérifiez à nouveau si des modifications simultanées ont eu lieu.
3. Vérifiez les commandes concernées en production avec des profils isolés et des données synthétiques. Testez selon les besoins la mise à jour de l’application installée, le fonctionnement hors ligne et la conservation des données. Préservez les ressources immuables nécessaires aux instantanés installés pris en charge. Ne consultez et ne remplacez aucun enregistrement d’un apprenant réel.

Pour chaque requête, Cloudflare choisit le Worker et les ressources associées. Une vérification ordinaire réussie couvre les sites qui ont traité les requêtes de test. Les requêtes associées peuvent brièvement utiliser des versions différentes pendant les changements de trafic. [Décalage de version Cloudflare et ressources statiques](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

En cas d’échec, le processus commun peut uniquement annuler son propre déploiement de préproduction ou de production, identifié par une marque unique. Vérifiez que `/today` renvoie l’identifiant du Worker d’origine et comparez la taille en octets et l’empreinte de chaque réponse aux valeurs enregistrées. N’écrasez jamais le déploiement d’un autre opérateur. Si le délai est dépassé ou le résultat incertain, vérifiez l’opération en cours avant de réessayer un envoi, une bascule du trafic ou un push. En cas de suspension, d’identifiants invalides ou de refus d’accès, cessez les modifications. Suivez les consignes du fournisseur pour les nouvelles tentatives ou la réinitialisation sans changer de compte ni de jeton.

## 4. Synchroniser GitHub sans lancer la CI {#4-synchronize-github-without-ci}

Après validation en production, synchronisez les mêmes sources contrôlées en un seul nouveau commit marqué `[skip ci]`. Effectuez un transfert groupé puis une comparaison complète de l’arborescence distante. Examinez tout changement inattendu d’état des workflows avant de poursuivre.

Si la vérification obligatoire `checks` bloque la mise à jour de main, l’autorisation existante couvre uniquement la dérogation suivante.

1. Conservez le SHA complet du dernier commit de main et la réponse intégrale décrivant la protection de la branche.
2. Consignez la modification et assouplissez temporairement la seule exigence `checks` pour le fast-forward précis qui a été vérifié. Maintenez les autres protections, leur application aux administrateurs et les interdictions de force-push, de suppression de la branche et de contournement par les administrateurs.
3. Avancez uniquement par fast-forward sans forcer. Arrêtez-vous si le dernier commit ou les règles de protection ont changé ou présentent un conflit.
4. Quelle que soit l’issue, rétablissez immédiatement l’exigence initiale dans `finally`. Comparez les réponses complètes avant et après l’opération. Si le rétablissement échoue, le travail reste inachevé et doit être repris immédiatement.

Ne créez ni PR superflue ni faux statut de réussite. Vérifiez en une seule requête ciblée qu’aucun workflow Actions n’a été lancé pour le SHA des sources. Supprimez uniquement les branches terminées de cette tâche après autorisation explicite et vérification du SHA attendu. En cas d’échec de la synchronisation GitHub après validation de Cloudflare, corrigez la synchronisation des sources sans redéployer le site ni revenir en arrière.

Consignez les preuves qui identifient précisément le code source et la compilation, la version et le déploiement sur Cloudflare, les résultats de validation des ressources et des routes, le commit GitHub, le nombre d’exécutions des workflows, le rétablissement des protections et les éventuelles opérations de récupération. Pour la réponse finale, suivez la [règle de livraison de l’aperçu local](../../../AGENTS.md).

## Périmètre de la reprise {#recovery-boundaries}

| Échec | Portée de la récupération | Preuve requise |
|---|---|---|
| Panne de l’interface ou du Worker | Le processus protégé annule uniquement son propre déploiement en échec. Tout retour manuel exige un périmètre explicitement autorisé | Déploiement antérieur attendu, fichier d’entrée, Service Worker et ressources vérifiés. Révocations préservées |
| Schéma incompatible | Arrêter les écritures concernées. Appliquer un correctif validé ou effectuer une restauration isolée autorisée séparément | Sessions et révocations de référence préservées. Le retour au code antérieur n’annule pas les modifications de D1 |
| Ressource immuable manquante | Restaurer les octets d’origine et le catalogue approuvés | Empreintes identiques et réouverture sûre des instantanés installés pris en charge |
| Perte ou rotation de clé | Appliquer un plan distinct à la clé des jetons et à celle des partages | Aucune réactivation des droits expirés ou révoqués. Les instantanés du projet ne contiennent pas les clés |
| Défaillance du navigateur ou du profil | Exporter les données conservées, les vérifier puis les importer dans un nouveau profil | Profil d’origine intact. Réponses, instantanés et restrictions strictes liées à l’appareil conservés |
| Service distant indisponible ou quota épuisé | Conserver les identifiants des lots en attente et l’état des tentatives limitées | Les exercices installés, l’enregistrement local et l’export restent utilisables |

Utilisez le [guide de sauvegarde du projet](../../../docs/project-backups.md) pour restaurer le code source local et vérifier les exclusions et les règles de conservation.
