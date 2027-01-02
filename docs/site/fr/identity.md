---
title: "Authentification, synchronisation GitHub et MCP"
description: "Vérifiez la connexion GitHub, la synchronisation d’un dépôt privé et les connexions MCP dans un environnement isolé avant de distinguer les paramètres de production."
---

Pour `https://lingfern.com`, réutilisez la GitHub App et les liaisons du Worker en production. [`wrangler.jsonc`](../../../wrangler.jsonc) répertorie les liaisons et les identifiants publics de l’application. Le guide de [publication et de restauration](../../../docs/release-runbook.md) décrit les autorisations et les [vérifications avec les services réels](../../../docs/release-runbook.md#acceptance-boundaries). Consignez séparément les résultats de chaque déploiement.

## Développement local {#local-development}

L’apprentissage en local ne nécessite aucun identifiant de service distant.

Si l’aperçu utilise l’état d’authentification local, appliquez les migrations actuelles à la base de données émulée :

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Lancez [l’aperçu local ou les serveurs de développement](../../../docs/development.md#local-preview). Testez l’API dans un profil de navigateur temporaire. Pour vérifier les données enregistrées, gardez le même protocole, le même hôte et le même port pour l’interface.

La connexion locale via GitHub nécessite une GitHub App de développement autorisée séparément. Définissez `http://127.0.0.1:8787/api/auth/callback` comme URL de rappel et `/api/auth/setup` comme chemin de retour après l’installation. Pour un test autorisé du service réel, utilisez un dépôt privé dédié. Limitez les droits à la lecture de Metadata et à la lecture et l’écriture de Contents. Activez l’expiration des jetons. N’accordez aucun droit sur les e-mails, l’administration, les workflows, la création ou la suppression de dépôts.

Placez les valeurs de développement autorisées dans `.dev.vars.local`, que Git ignore. Excluez les identifiants du serveur de Git, des conversations, des variables `VITE_*`, des captures d’écran et des sauvegardes.

| Variable/association | Objectif |
|---|---|
| `GITHUB_CLIENT_ID` | Identifiant client public de l’application GitHub |
| `GITHUB_CLIENT_SECRET` | Échange des codes d’autorisation et gestion des jetons côté serveur |
| `GITHUB_WEBHOOK_SECRET` | Vérification de la signature du webhook à partir du corps brut de la requête |
| `TOKEN_ENCRYPTION_KEY` | Clé stable pour les jetons GitHub. Encodez 32 octets aléatoires en Base64 standard |
| `SHARE_ENCRYPTION_KEY` | Clé stable distincte pour les partages temporaires, les requêtes et les réponses des agents. Encodez 32 autres octets aléatoires en Base64 standard |
| `GITHUB_APP_SLUG` | Nom court public et vérifié de l’application, facultatif. À défaut, utilisez les paramètres d’installation |
| `SYNC_ENABLED` | La synchronisation exige `true` ainsi que les liaisons et secrets nécessaires à l’authentification |

## Maintenance en production {#production-maintenance}

Obtenez une autorisation explicite pour toute modification des ressources, domaines, identifiants ou migrations. Vérifiez la configuration concernée et conservez les identifiants de production. Stockez les secrets dans le Worker et excluez-les des exports de code source et des fichiers de l’interface. Les commandes de configuration des secrets peuvent transférer ou déployer le Worker. Suivez la procédure de production approuvée.

Conservez deux clés distinctes et stables. La perte de la clé des jetons rend illisibles les jetons GitHub stockés. Le remplacement de la clé de partage rend illisibles les instantanés existants et les données des tâches en attente. Révoquez les autorisations touchées ou laissez-les expirer selon le plan de récupération validé. Le serveur gère le chiffrement et peut déchiffrer les données. Il n’y a donc pas de chiffrement de bout en bout. Un retour en arrière du code ne restaure ni les clés ni les données D1.

| Point d'entrée | Objectif |
|---|---|
| `/api/auth/callback` | Rappel d’autorisation GitHub |
| `GET /api/auth/setup` | Vérifier le compte et les autorisations de la GitHub App installée, puis revenir aux paramètres |
| `POST /api/sync/inspect` | Vérifier les droits d’accès au dépôt sélectionné, son caractère privé, son contenu et le marqueur de profil éventuel |
| `POST /api/sync/bind` | Après confirmation, vérifier à nouveau le dépôt, créer `profile.json` si le fichier est absent et enregistrer l’association |
| `/api/auth/webhook` | Webhook signé par GitHub |
| `/mcp` | MCP via Streamable HTTP pour les instantanés partagés, les outils du catalogue et les tâches des agents |
| `GET /api/ai/agents?discover=1` | Vérifier la disponibilité de l’appairage et les clients actifs pour ce navigateur et ce groupe d’onglets. Une session ouverte permet aussi de découvrir les clients OAuth autorisés |
| `POST /api/ai/agents/pair` | Émettre un ticket à usage unique, l’échanger depuis le client prévu ou déconnecter le client appairé |
| `POST /api/ai/agents/pair/{connectionId}` | Envoyer, suivre, confirmer ou annuler une tâche appairée avec le cookie du navigateur et le groupe d’onglets |
| `POST /api/ai/agents/{connectionId}` | Gérer une tâche du client OAuth avec la session du site et le jeton CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorisation du fournisseur, reprise, jeton et inscription du client |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Découverte OAuth |

Utilisez une adresse HTTPS autorisée et accessible à GitHub. Laissez la vérification SSL activée. Sélectionnez l’événement `repository`. GitHub envoie aussi `github_app_authorization`, `installation` et `installation_repositories`. GitHub ne peut pas envoyer de webhooks directement à localhost. N’ajoutez pas de tunnel d’accès.

## Connexions MCP dans l’éditeur {#writing-mcp-connections}

Une même connexion peut servir à la rédaction, aux arbres, à la création de compagnons et à la correction des exercices de lecture ou d’écoute. L’appairage au site, la consultation des exercices partagés par OAuth et les appels aux outils externes ont des autorisations distinctes. Consultez le [guide des clients](../../../docs/mcp-clients.md).

Avant d’activer les [modèles d’agents externes](../../../docs/mcp-clients.md#answer-website-tasks), appliquez les migrations autorisées de l’[agent OAuth](../../../worker/migrations/0009_mcp_agents.sql) et de l’[appairage au site](../../../worker/migrations/0010_agent_pairs.sql) à la base configurée dans `AUTH_DB`. Définissez la clé stable `SHARE_ENCRYPTION_KEY` ci-dessus. Faites passer `/api/*` et `/mcp` par le Worker sans mise en cache. Conservez les cookies et en-têtes de même origine. Le site et l’agent se connectent à l’origine déployée. L’apprenant n’a pas besoin de relais local. Un hébergement purement statique ne peut pas exécuter ces points de terminaison.

Le site émet des invitations à usage unique via `/api/ai/agents/pair`. Les clients se connectent à `/mcp`. Un jeton d’appairage donne accès uniquement à `agent_next` et `agent_reply`. Le Worker vérifie le préfixe réservé, l’empreinte stockée et la durée de validité sans recourir aux autorisations du compte. OAuth utilise la ressource protégée et les portées `mcp:read` et `contexts:read`. Aucune des deux voies ne nécessite d’inscription dans la liste des outils externes autorisés. L’aperçu local peut créer des tables d’appairage isolées et une clé temporaire. Ouvrez une nouvelle session après son redémarrage. N’activez jamais `LOCAL_AUTH` sur un déploiement public.

Dans `WRITING_MCP_ENDPOINTS`, séparez par des virgules les URL HTTPS de confiance pour la rédaction, les arbres, les créations de croissance et l’évaluation des exercices. L’URL complète, chemin compris, doit correspondre exactement à celle saisie dans **Serveur MCP → Outils externes** ou dans l’extension de rédaction. Excluez les paramètres de requête, les fragments, les identifiants et les ports explicites. Une liste vide désactive les appels aux outils externes. Chaque utilisateur saisit son éventuel jeton Bearer dans les paramètres de connexion. [Configuration utilisateur](../../../docs/writing.md#imported-extensions)

Pour un test local, remplacez l’URL d’exemple dans `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` par l’URL publique du service de confiance. Ne passez jamais d’identifiants en ligne de commande. Le proxy exige une correspondance exacte de l’URL et refuse les redirections. Limitez les requêtes aux destinations publiques et conservez la CSP de même origine. Le proxy ne peut ni joindre l’adresse de bouclage de l’apprenant ni lancer un programme local. Un service stdio exige une passerelle Streamable HTTP authentifiée et gérée séparément. N’exposez jamais un interpréteur de commandes généraliste, le système de fichiers ou un proxy ouvert.

Les requêtes aux modèles et aux outils empruntent des routes distinctes de même origine. Le Worker utilise la clé du fournisseur choisi pour authentifier les requêtes au modèle. Envoyez le jeton de courte durée d’un outil uniquement à son serveur autorisé. Excluez les corps de requête et les en-têtes d’autorisation des journaux, des caches et des analyses. Les tâches liées par appairage utilisent le cookie du navigateur et le groupe d’onglets. Les tâches OAuth exigent une session ouverte sur le site, une protection CSRF et une autorisation distincte du client. Les identifiants restent séparés. Les données de la tâche restent chiffrées jusqu’à l’annulation, l’accusé de réception ou le nettoyage après expiration.

## Vérifications après modification de ces chemins {#verification-when-these-paths-change}

Exécutez `npm run test:sync` et `npm run test:mcp` avec des identités de test isolées. Consignez à part les vérifications autorisées avec les services réels. Voir le [périmètre de validation](../../../docs/release-runbook.md#acceptance-boundaries).

Le test facultatif `npm run test:mcp -- --check-share-expiry` limite à cinq minutes la durée de validité d’un partage fictif. Prévoyez aussi du temps pour la préparation et les autres [tests de MCP et du cycle de vie des partages](../../../tests/mcp-worker.mjs).
