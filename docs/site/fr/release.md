---
title: "Vérification des versions et reprise après incident"
description: "Vérifiez les autorisations et la version candidate, consignez le déploiement et la synchronisation du code, puis définissez le périmètre de reprise."
---

Utilisez cette procédure pour une publication autorisée ou pour le récupération de production. Vérifiez l'origine en temps réel et l'état de déploiement. [Configuration locale et vérifications](../../../docs/development.md)

## Périmètre de validation {#acceptance-boundaries}

Utilisez uniquement les preuves acceptées lorsqu'elles concernent une source, une configuration et un comportement qui restent identiques. L'acceptation routine d'un site web inclut la faisabilité locale et les régressions de réactivité. Une matrice dédiée aux appareils physiques, aux opérateurs ou à la révision est requise uniquement lorsque le responsable définit ce champ de vue.

Vérifiez l'identité réelle et la synchronisation interdispositifs avec un compte synthétique autorisé et un dépôt. Intégrez l'isolement du compte, des modifications en mode hors ligne simultanées, des tentatives de réintroduction et la suppression. Utilisez des parts synthétiques à durée limitée pour vérifier l'expiration de l'API, la découverte, la révocation et le rejet du porteur. Des observations à durée naturelle longue, la récupération en cas de perte de clé ou la performance du réseau national nécessitent des preuves spécifiques.

L'enseignement et les audits des sources établissent un soutien pour les combinaisons tâche et source vérifiées. Le rapport du comportement de pratique mesuré est indépendant des niveaux de compétence ou des résultats d'apprentissage. [Matrice de couverture pédagogique](../../../docs/teaching-coverage-matrix.md)

Sélectionnez [vérifications locales](../../../docs/development.md#checks) pour le comportement affecté. Couvrez les échecs de transaction et d'importation, les conflits, la suppression et le replay, l'isolement des comptes, l'expiration et la révocation, ainsi que le récupération des mises à jour en mode hors ligne si applicable. Enregistrez les résultats synthétiques et ceux fournis par le fournisseur de manière séparée.

## Autorisation et ordre des opérations {#authorization-and-order}

Une demande de publication sur un site autorise cette séquence. Exécutez les vérifications locales pertinentes, vérifiez une déployment directe sur Cloudflare, puis synchronisez la même source vers GitHub sans CI GitHub. Utilisez l'exception de vérification principale limitée uniquement quand nécessaire. Préparation et vérification locales utilisent le prévision local.

Pour des travaux de documentation en dehors de la génération et du déploiement des assets du site web, utilisez les [tests du dépôt](../../../tests/repository.test.mjs). Une publication de source autonome nécessite un cadre d'autorisation distinct. L'exception main-check ci-dessous est limitée à la séquence de release vérifiée du site web.

Les paramètres génèrent des [instructions de connexion](../../../src/app/api/agentPrompt.ts) selon les méthodes disponibles. La compilation extrait le connecteur HTTP des clients hébergés du [guide de l’agent](../../../docs/lingfern-agent.en.md). [À propos, ses crédits et les descriptions des pages traduites](../../../docs/development.md#guides-and-about) sont également inclus sur le site, ainsi que les avis situés sous `public/`.

Conserve les vérifications et la déployment désactivés sur GitHub. Gardez leurs [garde-verification](../../../tests/ci-verification.test.mjs) et utilisez des secrets au niveau minimal. L'activation, l'envoi ou le redémarrage d'un workflow nécessitent une autorisation explicite d'un mainteneur. Utilisez `[skip ci]` comme garde supplémentaire sur le commit.

Des modifications de ressource/compte/ domaine, de nouvelles migrations incompatibles, de rotations de secrets, de restaurations de données en production, d'actions destructrices ou de contournements de protections étendues nécessitent un cadre d'encadrement explicite. La publication régulière conserve le compte existant, le worker, le domaine, les bindings et les secrets stables. Ne demandez jamais de valeurs de secrets dans un chat.

## 1. Préparer le code source exact {#1-prepare-the-exact-source}

1. Vérifiez le terminal de check-out, la protection des branches, ainsi que l’état de Cloudflare. Conservez les travaux non finalisés et l’historique de Git. Ne utilisez pas les commandes de reset, de nettoyage ou de push forcé. Suivez les procédures de sauvegarde du projet ([procédures de sauvegarde](../../../docs/project-backups.md)) avant toute modification et avant la livraison, à moins que le mainteneur ne décide explicitement de ne pas effectuer de sauvegardes.
2. Terminez les vérifications locales appropriées ([local checks](../../../docs/development.md#checks)), sur la source stable.
3. Vérifiez la limite d'export actuelle dans `scripts/release-files.mjs`. `npm run release:files -- --check` vérifie la source autorisée sans la copier. Si la publication nécessite un export, passez une nouvelle destination absolue. Utilisez l'inventaire résolu par le script à partir de la source revue.
4. Enregistrer les hachages des sources, les versions de Node/lockfile, les configurations et les hachages de migration, le catalogue des ressources, les indicateurs de construction et la taille/SHA de chaque fichier publié. Exclure les originaux privés, les preuves, les credentials, les profils réels, les données de navigateur, les sauvegardes, les dépendances et les sorties de diagnostic. Conserver les avis relatifs à des composants tiers et les origines précises ; les sources inchangées n'ont pas besoin d'un audit des droits global.
5. Pour une publication sur un site web, compilez une seule fois à partir de la source revue. Exécutez `npm run check:dist`, `npm run deploy:check` et `npm run test:worker -- --isolated` sur ce résultat. Réutilisez ces résultats à partir de [vérifications locales](../../../docs/development.md#checks) lorsque les entrées et les sorties sont inchangées. Le test en mode sec vérifie l'agrégation. Les validations de staging et de production suivent ci-dessous.

## 2. Préserver la configuration de production {#2-preserve-production-configuration}

Vérifiez la configuration [Worker](../../../wrangler.jsonc) par rapport au [release guard](../../../scripts/release-config.mjs) et aux [tests d'isolation locale](../../../tests/repository.test.mjs). La configuration [Identity](../../../worker/identity-setup.md) aborde les callbacks, les permissions et la gestion des clés.

Ne pas exécuter à nouveau des migrations ni exporter des données privées de production pour une mise à jour ordinaire. Vérifiez les besoins en migration et en récupération lorsque ces chemins changent effectivement ; un retour en arrière du code ne réinverse pas les modifications D1 ou les changements clés.

## 3. Déployer et vérifier {#3-deploy-and-verify}

Utilisez le login Cloudflare local existant avec les [fonctions de release protégées](../../../scripts/deploy-verified.mjs). L'entrée CLI et `npm run deploy` nécessitent un contexte GitHub Actions protégé. Pour une release locale, utilisez les fonctions partagées avec des opérations authentifiées Wrangler. [Tests de staging, de promotion et de rollback](../../../tests/deployment.test.mjs)

1. Enregistrez la déployment actuelle, la configuration et les hachages d'entrée et de Service Worker.
2. Vérifiez le candidat et le site promu contre la même build scellée. Révérifiez les modifications concurrentes avant d'accepter le résultat.
3. Vérifiez les contrôles de production affectés et les mises à jour, téléchargements en mode hors ligne ou sauvegardes de données dans des profils synthétiques isolés. Conservez les ressources immuables nécessaires aux snapshots installés pris en charge. Ne pas examiner ni modifier les enregistrements de apprenants réels.

Cloudflare choisit le Worker et son ensemble d'actifs pour chaque requête. Une vérification ordinaire réussie couvre les emplacements ayant traité les sondages. Les requêtes associées peuvent brièvement utiliser des versions différentes pendant les changements de trafic. [Décalage de version Cloudflare et actifs statiques](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

En cas d'échec, le pipeline partagé peut restaurer uniquement la déployment promu/étape marquée de manière unique et doit vérifier l'entrée/SW d'origine. Il ne doit jamais surécrire une autre opération. Après timeout ou résultat inconnu, vérifiez l'opération existante avant de réessayer une upload, un changement de trafic ou un push. Arrêtez les mutations en cas de suspension, de credentials invalides ou de refus de permission ; respectez les instructions de réessai/réinitialisation du fournisseur sans changer de compte ou de token.

## 4. Synchroniser GitHub sans lancer la CI {#4-synchronize-github-without-ci}

Après l'acceptation en production, synchronisez la source revue identique dans un commit avancé marqué `[skip ci]`. Utilisez un transfert batch et une comparaison d'arbre distant complet. Vérifiez les modifications inattendues de l'état de workflow avant de poursuivre.

Si les blocs de contexte requis `checks` sont conservés, l'approbation générale ne couvre que cette exception limitée :

1. Capturer la réponse principale actuelle et la protection complète de la branche.
2. Journalisez la modification et relaxez uniquement le contexte `checks` pour un fast-forward vérifié et rapide. Gardez l'enforcement administrateur et toutes les autres configurations de protection, y compris les interdictions de force-push, de suppression et de bypass administrateur.
3. Avance rapidement sans force ; arrête sur une tête modifiée/contradictoire ou une règle de protection.
4. Restaurer immédiatement la demande initiale dans `finally` à chaque résultat et comparer la réponse de protection avant/après. Un échec de restauration constitue un travail incomplet nécessitant une résolution immédiate.

Ne créez pas de PR redondant ni de statut de succès synthétique. Vérifiez zéro exécution d'Actions pour le SHA source avec une lecture limitée. Supprimez uniquement des branches dont la tâche est propriétaire et complétée, avec vérification du SHA attendu. Une erreur de synchronisation GitHub après une acceptation saine par Cloudflare est une tâche de synchronisation de source, et non une raison de redéploiement ou de retour en arrière du site.

Enregistrez la preuve exacte de source/compilation, la version Cloudflare, la déployment, l'acceptation des assets et des routes, le commit GitHub, le nombre de runs de workflow, la restauration de protections et toute récupération. Utilisez la règle de livraison [prévisualisation locale](../../../AGENTS.md) pour la réponse finale.

## Périmètre de la reprise {#recovery-boundaries}

| Échec | Portée de la récupération | Preuve requise |
|---|---|---|
| Frontend/Worker défectueux | Un pipeline sécurisé récupère automatiquement son échec précédent ; un retour en arrière manuel nécessite un portée explicite | Corriger la version précédente, entrée/SW/resources et conserver les annulations |
| Schéma incompatibles | Arrêter les écritures affectées ; vérifier la correction en avant ou l'approbation séparée de la restauration isolée | Les sessions/revocations autorisées sont conservées ; un rollback du code ne annule pas D1 |
| Ressource immuable manquante | Restaurer des octets approuvés et immuables/catalogue | Hashes exacts et snapshots installés pris en charge se réouvrent de manière sécurisée |
| Clé perdue/rotée | Plan avec token/clé partagée | Aucune réactivation de grants expirés ou annulés ; les snapshots de projet ne contiennent pas de clés |
| Échec du navigateur/profil | Exporter les données conservées ; les valider et les importer dans un nouveau profil | Profil original inchangé ; réponses/échantillons et contraintes strictes par appareil conservés |
| Panne/limite de quota éloignée | Conserver les IDs des lots en attente et l'état de rétention limité | Installation du apprentissage, sauvegarde locale et export continuent |

Utilisez le [guide de sauvegarde du projet](../../../docs/project-backups.md) pour la restauration de la source locale, les exclusions et la conservation.
