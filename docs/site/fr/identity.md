---
title: "Authentification, synchronisation GitHub et MCP"
description: "Vérifiez la connexion GitHub, la synchronisation d’un dépôt privé et les connexions MCP dans un environnement isolé avant de distinguer les paramètres de production."
---

Utilisez les bindings existants de l'application et du worker de production pour `https://lingfern.com`. [`wrangler.jsonc`](../../../wrangler.jsonc) liste les bindings et les identifiants publics de l'application. [Mise à jour et récupération](../../../docs/release-runbook.md) définit l'autorisation et les [vérifications du fournisseur réel](../../../docs/release-runbook.md#acceptance-boundaries). Enregistrez le résultat séparément pour chaque déploiement.

## Développement local {#local-development}

L'apprentissage local n'a pas besoin de crédentielles distantes.

Pour une prévisualisation utilisant un état d'identité local, appliquez les migrations actuelles à la base de données émulee :

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Démarrer les [serveurs de prévisualisation ou de développement](../../../docs/development.md#local-preview). Utiliser un profil de navigateur temporaire pour les tests API et conserver la même origine du frontend lors de la vérification des données enregistrées.

Un connectage local réel nécessite une application GitHub dédiée et autorisée pour le développement. Son callback est `http://127.0.0.1:8787/api/auth/callback`, avec un retour d'installation `/api/auth/setup`. Pour une vérification de fournisseur réel autorisé, sélectionnez un dépôt privé dédié avec lecture des métadonnées, lecture/écriture des contenus et expiration du token. Ne pas inclure les permissions email, administration, workflow, création et suppression de référentiels dans l'application.

Mettez les valeurs des variables de développement autorisées dans l'ignoré `.dev.vars.local`. Ne pas inclure les valeurs du serveur dans Git, les échanges, `VITE_*`, les écrans d'affichage et les sauvegardes.

| Variable/association | Objectif |
|---|---|
| `GITHUB_CLIENT_ID` | Identifiant du client de l'application publique |
| `GITHUB_CLIENT_SECRET` | Opérations de code/définition côté serveur |
| `GITHUB_WEBHOOK_SECRET` | Vérification du webhook de corps brut signé |
| `TOKEN_ENCRYPTION_KEY` | Bytes aléatoires stables 32 en Base64 standard pour les tokens GitHub |
| `SHARE_ENCRYPTION_KEY` | Une clé Base64 stable 32 octets pour partages temporaires, demandes et réponses des agents |
| `GITHUB_APP_SLUG` | Slug public vérifié facultatif ; sinon, utiliser les paramètres d'installation |
| `SYNC_ENABLED` | Doit être `true` accompagné des bindings/secrets d'identité requis pour la disponibilité de la synchronisation |

## Maintenance en production {#production-maintenance}

Les modifications concernant les ressources, le domaine, les credentials et la migration nécessitent une approbation concrète. Vérifiez la configuration affectée et conservez les IDs de production. Stockez les secrets sur le Worker, en dehors des exports de sources et des assets du frontend. Les commandes d'entrée secrète peuvent télécharger ou déployer une version Worker, donc suivez la procédure de production approuvée.

Les clés de token et les clés de partage doivent rester distinctes et stables. La perte de la clé de token rend les tokens en provenance des upstreams non lisible ; la rotation de la clé de partage rend les snapshots existants et les payloads en attente non lisible. Annulez ou expirez les autorisations affectées selon un plan de rotation ou de récupération revu. Le chiffrement géré par serveur n'est pas du chiffrement à clé échangée ; un retour en arrière du code ne restaure pas les clés ni les données D1.

| Point d'entrée | Objectif |
|---|---|
| `/api/auth/callback` | Appel de rappel d'authorization GitHub |
| `/api/auth/setup` | Compte vérifié/installation/configuration du dépôt |
| `/api/auth/webhook` | Webhook signé GitHub |
| `/mcp` | MCP HTTP streamable pour les snapshots partagés, les outils de catalogue et les tâches d'agent |
| `GET /api/ai/agents?discover=1` | Disponibilité du pairing et clients actifs pour ce navigateur et cette onglet. Une session connectée peut également détecter les clients OAuth autorisés. |
| `POST /api/ai/agents/pair` | Émettre un ticket unique, le récupérer auprès du client prévu ou déconnecter le client associé |
| `POST /api/ai/agents/pair/{connectionId}` | Envoyer, vérifier, confirmer ou annuler une tâche associée avec le cookie du navigateur et le groupe de tab |
| `POST /api/ai/agents/{connectionId}` | Gérer une tâche de client OAuth avec la session du site et le token CSRF |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Autorisation du fournisseur, reprise, jeton et inscription du client |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | Découverte OAuth |

Les webhooks nécessitent un HTTPS et une vérification SSL accessibles. Sélectionnez l'événement `repository` ; GitHub fournit également `github_app_authorization`, `installation` et `installation_repositories`. Un localhost simple ne peut pas recevoir des livraisons ; ne pas ajouter un tunnel d'accès.

## Connexions MCP dans l’éditeur {#writing-mcp-connections}

La même connexion peut être utilisée pour l'écriture, la construction d'arbres de structure, la création de compagnons, ainsi que pour l'évaluation de la lecture ou de l'écoute. Le partage de site, l'accès OAuth aux exercices partagés et l'accès aux outils externes ont des autorisations distinctes. Consultez le [guide client](../../../docs/mcp-clients.md) pour les chemins de configuration correspondants.

Pour les [modèles d'agents externes](../../../docs/mcp-clients.md#answer-website-tasks), appliquez les migrations [d'agent OAuth](../../../worker/migrations/0009_mcp_agents.sql) et [de paire de site](../../../worker/migrations/0010_agent_pairs.sql) sur `AUTH_DB` configuré avant d'activer le site. Définissez la version stable `SHARE_ENCRYPTION_KEY` ci-dessus. Faire passer `/api/*` et `/mcp` par le Worker, conserver les cookies et en-têtes de même origine, et ignorer les caches. Le site et l'agent se connectent à l'origine déployée. Les apprenants n'ont pas besoin d'un relais local. Un hôte statique ne peut pas exécuter ces points d'entrée.

Le site web envoie des invitations à usage unique via `/api/ai/agents/pair`. Il y a une seule URL MCP, `/mcp`. Un porteur de paire peut utiliser uniquement `agent_next` et `agent_reply`. Le Worker vérifie son prédicat réservé, le digest stocké et le bail, sans recourir aux autorisations de compte. Les clients OAuth utilisent les ressources protégées et les portées existantes, y compris `mcp:read` et `contexts:read`. Aucune route n'a besoin d'une entrée dans la liste d'autorisation sortante. La prévisualisation locale peut créer ses propres tables de paire isolées et une clé de chiffrement volatile. Redémarrez la session après avoir redémarré ce aperçu. Ne jamais activer `LOCAL_AUTH` sur une déployment publique.

Configure `WRITING_MCP_ENDPOINTS` avec une liste de URLs HTTPS de points de terminaison fiables, séparés par des virgules, pour les connexions sortantes depuis Writing, les arbres de structure, les œuvres de croissance et l'évaluation des exercices. Utilisez l'URL complète, y compris le chemin, exactement telle qu'elle est saisie dans **Serveur MCP → Outils externes** ou l'extension Writing. Omettez les paramètres de requête, les fragments, les credentials et les ports explicites. Une liste d'autorisation vide désactive l'adaptateur de sortie. Les utilisateurs saisissent tout token de porteur dans leurs propres paramètres de connexion. [Configuration utilisateur](../../../docs/writing.md#imported-extensions)

Pour un test local, utilisez `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` en remplaçant l'URL de service public de confiance. Ne jamais transmettre des credentials sur la ligne de commande. Le proxy vérifie l'URL exacte et refuse les redirigés. Gardez le routage de récupération limité aux contenus publics et la politique de sécurité de même origine (CSP). Il ne peut pas atteindre le bouclier du apprenant ni lancer un exécutable local. Un service stdio nécessite un pont HTTP Streamable administré et authentifié séparément. Ne jamais exposer une shell générale, un système de fichiers ou un proxy d'ouverture.

Les demandes de modèle et d'outils utilisent des routes distinctes mais de même origine. Seules les demandes d'outils approuvées peuvent transporter le token de portée temporaire de leur serveur. Le Worker doit voir la clé du fournisseur sélectionnée pour construire l'authentification vers le haut. Ne conservez pas les corps de requête ni les en-têtes d'authentification dans les logs, les caches ou les outils d'analytique. Le chemin de l'agent utilise la session du site web authentifiée, une protection CSRF et un accord OAuth distinct. Il stocke les charges de tâches chiffrées jusqu'à leur annulation, leur confirmation ou leur nettoyage en cas d'expiration. Les deux chemins ne partagent pas des identifiants.

## Vérifications après modification de ces chemins {#verification-when-these-paths-change}

Utilisez `npm run test:sync` et `npm run test:mcp` avec des identités synthétiques isolées. Enregistrez tout élément de preuve provenant de fournisseurs réels, uniquement autorisés, séparément. [Limites d'acceptation](../../../docs/release-runbook.md#acceptance-boundaries)

Autorisez cinq minutes pour le test facultatif d'expiration accélérée avec `npm run test:mcp -- --check-share-expiry`. [Vérifications de la durée de vie de l'application et du partage](../../../tests/mcp-worker.mjs)
