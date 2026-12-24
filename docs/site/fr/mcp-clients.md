---
title: "Connexions, autorisations et partage avec les clients MCP"
description: "Distinguez les tâches envoyées depuis un onglet associé et les instantanés d’exercices partagés explicitement. Vérifiez les outils accessibles à chaque client."
---

- **Utilisez les modèles d'un agent dans Lingfern.** Copiez l'invitation dans [Paramètres de l'assistant IA](https://lingfern.com/settings/assistant). Suivez [Réponse aux tâches du site web](#answer-website-tasks) pour les exigences du client. Aucune installation sur le dispositif du apprenant n'est nécessaire.
- **Lire une réponse enregistrée dans un autre client.** [Partager un instantané](#connect-and-share) avec cette connexion. Chaque partage a une date d'expiration.
- **Appeler un outil externe depuis Lingfern.** Entrez l'adresse HTTPS approuvée du serveur de l'outil sous [Serveur MCP → Outils externes](../../../docs/writing.md#imported-extensions). Exécutez un outil sélectionné ou proposez un ensemble pour une requête. Chaque appel et son résultat doivent être revus.

## Se connecter et partager {#connect-and-share}

Ajoutez `https://lingfern.com/mcp` aux paramètres de serveur **HTTP streamable** du client. Effectuez la connexion OAuth avec l'identité GitHub que vous utilisez sur Lingfern. L'autorisation de connexion accorde l'accès aux outils approuvés. Chaque snapshot nécessite un partage séparé.

Pour le développement local, copiez l'adresse indiquée sur la carte **Assistant IA** dans [Paramètres](https://lingfern.com/settings). Le prévisualisation généré utilise son propre point d'origine. La page de développement Vite pointe vers le Worker local. Le client doit être en mesure d'accéder à cette adresse. Un agent hébergé ne peut pas atteindre votre ordinateur via son interface de boucle locale.

1. Ouvrez une réponse de pratique complétée et développez **Interroger l’IA**. Sélectionnez et prévisualisez le contenu, la réponse et les retours à inclure.
2. Développer **Mettre à disposition d’un assistant connecté**, choisir **Charger les clients autorisés**, sélectionner le **Client destinataire**, valider le contenu affiché et cliquer sur **Confirmer l’envoi**.
3. Connecté, ouvrez **Partage et permissions des clients** dans la carte **Assistant IA** sur la page principale **Paramètres**. Actualisez la liste pour consulter ou révoquer des partages et des connexions. Un instantané expire 24 heures après le téléchargement ou lorsque la connexion expire, selon lequel survient en premier.

Un accès direct via le navigateur peut afficher HTTP 401. Les clients MCP utilisent le défi de découverte de l'endpoint `WWW-Authenticate` pour démarrer OAuth. La synchronisation du dépôt doit être configurée séparément.

## Configuration par client {#client-families}

Suivez le guide de configuration du fournisseur et la politique de l'administrateur pour votre client. Voir [compatibilité du protocole](#protocol-compatibility) pour la portée des tests locaux.

| Client | Chemine de connexion | Référence officielle |
|---|---|---|
| ChatGPT | Ajoutez l'endpoint en tant serveur MCP personnalisé où cela est autorisé dans votre espace de travail. Sélectionnez OAuth et complétez la connexion. | [Configuration personnalisée de l'API MCP de ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Exécuter `codex mcp add lingfern --url https://lingfern.com/mcp`. Si la connexion reste en attente, exécuter `codex mcp login lingfern`. | [Paramètres de Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | Ajouter un serveur HTTP MCP distant et compléter son authentification OAuth. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE et CLI | Ajoutez l'URL MCP distant et complétez OAuth où applicable. Vérifiez la politique du workspace. | [Guide Cursor MCP](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | Ajouter un serveur HTTP MCP via l'écran de personnalisation des serveurs MCP ou le fichier de configuration approprié ; authentifier lorsque demandé. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Utilisez `httpUrl` pour le streaming HTTP et la découverte dynamique OAuth. Si vous configurez des portées de manière explicite, utilisez `mcp:read` et `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Configure un serveur Streamable HTTP distant dans un client offrant OAuth pour des serveurs personnalisés. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Ajouter un connecteur HTTPS MCP personnalisé, dans la mesure où les politiques du produit et de l'équipe le permettent. Effectuer une intégration OAuth pour votre propre compte. Les politiques de connecteur d'une équipe ne permettent pas d'accéder aux partages d'apprenants. | [Connecteurs Grok](https://docs.grok.com/grok/connectors), [Bot Grok MCP](https://docs.grok.com/grok-bot/mcp), [Équipes de bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Ajouter un serveur MCP HTTP distant et compléter le flux OAuth du navigateur. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| API de réponses de Grok / xAI et d'autres SDK d'agents hébergés | Fournissez l'URL MCP et un token valide obtenu par le client OAuth de l'application. Gardez l'acquisition, le renouvellement et le stockage du token dans l'application elle-même, en dehors des prompts envoyés au modèle. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Autres agents MCP, y compris des extensions d'éditeur et des bots | Utilisez le même point d’entrée si le client prend en charge un Streamable HTTP distant avec découverte/OAuth DCR ou CIMD. Un client SSE uniquement stdio ou déprécié nécessitant deux points d’entrée doit être mis à jour vers un client/transport pris en charge. | [autorisation MCP](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

Dans chaque configuration, l'application est un client de Lingfern. Seul un runtime actif qui implémente [le contrat de tâche](#answer-website-tasks) peut répondre aux requêtes du site. Une simple liste d'outils ou un login OAuth réussi ne procure pas de capacité de génération.

- **Codex** peut consommer l'endpoint distant. La [référence CLI](https://developers.openai.com/codex/cli/reference) mentionne la suppression du serveur MCP autonome. Le [serveur d'application](https://developers.openai.com/codex/app-server) dispose de son propre protocole JSON-RPC. Utilisez uniquement la liste des modèles pour la découverte. Il ne peut pas servir de URL HTTP sortant streamable.
- **Claude Code** peut consommer un MCP distant. Son [`claude mcp serve`](https://code.claude.com/docs/en/mcp) local expose des outils à un hôte distant via stdio. Il ne reçoit pas automatiquement des tâches de site web. Désactivez les outils fichier et commande lorsqu'un travail est en cours.
- **Cursor** documente une connexion client. Utilisez `external` uniquement lorsque la session en cours peut enregistrer son modèle réel, attendre des tâches, vérifier l'annulation et renvoyer une réponse. Sinon, utilisez uniquement les outils partagés.

Aucun tunnel, proxy de connexion, clé API partagée ou token GitHub n'est nécessaire. Ne mettez jamais de cookies de site web, des identifiants GitHub en aval ou un token de porteur dans un prompt, un dépôt, une capture d'écran ou un argument de commande. Un agent hébergé pourrait nécessiter une souscription propre à son modèle/API ; les vérifications locales de Lingfern ne font pas appel à des fournisseurs payants.

## Autorisations et outils {#permissions-and-tools}

| Portée | Accès |
|---|---|
| `mcp:read` | Accès au protocole MCP, requis pour toutes les connexions |
| `contexts:read` | Lisez les snapshots partagés avec cette connexion et gérez la découverte du modèle ainsi que les tâches de site grâce à `agent_next` et `agent_reply` |
| `materials:read` | Résumés du catalogue de cours publics |
| `offline_access` | Mise à jour facultative de l'accès, avec une durée de connexion allant jusqu'à 30 jours |

La découverte suggère `mcp:read contexts:read`. Si un client omet la portée, l'autorisation propose ces deux portées. Les utilisateurs peuvent refuser l'accès au contexte. Les connexions durent jusqu'à une heure sans nécessiter un rafraîchissement. Chaque lecture vérifie les portées approuvées, l'expiration et la révocation.

`search(query)` recherche uniquement dans les **titres** de 20 instantanés partagés au maximum, encore valides pour cette connexion. `fetch(id)` lit un instantané autorisé. Les URL renvoient aux paramètres de partage, accessibles après connexion.

L'endpoint retourne un JSON structuré et du texte JSON correspondant. `list_shared_contexts` et `read_shared_context` partagent la même limite de partage. `search_materials` utilise un champ de portée distinct. `get_practice_template` retourne `NO_REVIEWED_TEMPLATE` lorsque aucun modèle revu à livrer n'est disponible.

## Répondre aux demandes du site {#answer-website-tasks}

| Ce que vous voyez | Qu'est-ce à vérifier |
| --- | --- |
| Un client est autorisé mais le picker ne possède pas de modèles | Lance la boucle de tâche du client et enregistre ses modèles disponibles. Réouvre le sélecteur de modèle pour actualiser la découverte. |
| La connexion a disparu | Utilisez l'onglet original et le profil. Vérifiez si le client continue de faire des requêtes périodiques. Si le ticket unique est expiré avant le pairing, copiez un nouveau prompt. |
| Les réponses modèles dans Rédaction, mais l'évaluation est ailleurs | Vérifiez les tâches de lecture et d'écoute dans **Paramètres → Assistant IA**. Utilisez l'action de modèle partagé uniquement si vous souhaitez remplacer les deux surcharges. |
| Un agent répond mais ne peut pas récupérer un exercice enregistré | Pour une récupération ultérieure, autorisez un client OAuth avec `contexts:read` et partagez une snapshot avec ce client spécifique. |

### Associer un client depuis le site {#pair-from-the-website}

1. Dans la barre latérale « Écriture ou arbre », sélectionnez **Réglages de l’assistant → Serveur MCP**. Ou allez dans **Paramètres → Assistant IA → Serveur MCP**. Sous **Agent externe**, sélectionnez **Copier les instructions**, puis envoyez le texte copié en privé à l’agent concerné. Les [instructions publiques](../../../docs/lingfern-agent.en.md) expliquent comment utiliser cet assistant. Seulement le site génère une invitation. Elle expire en cinq minutes, fonctionne une seule fois et est remplacée si vous la copiez à nouveau.
2. L'agent a besoin d'un client HTTP côté serveur autorisé, d'un état de session privé, d'un moyen de recevoir continuellement des tâches et d'accès aux modèles annoncés. Un environnement exécuté en ligne peut exécuter le JavaScript inclus ou envoyer les mêmes requêtes HTTP. Aucune application de bureau, relais local, package, tunnel, compte Lingfern ou clé API n'est requise pour cette méthode. Un échange avec recherche web ou lecture de page ne peut pas accomplir cela.
3. Laissez la session de l'agent ouverte. Vérifiez que le nom de connexion et le code à huit caractères affichés correspondent à ceux figurant sur le site web. Après l’association, Lingfern sélectionne automatiquement cet agent et un modèle disponible. [Vous pouvez changer d’agent ou de modèle dans la barre latérale](../../../docs/writing.md#use-an-external-agent-over-mcp). Un nom de modèle enregistré seul ne peut pas reconnector un client expiré. Ne soumettez pas de contenu si les codes diffèrent. Si vous lancez l’association dans la barre latérale de l’assistant, vous retrouvez votre brouillon dès que le client a enregistré ses modèles. Vous décidez quand l’envoyer. Si le destinataire est incertain, choisissez l’agent à l’aide du code de connexion.
4. Utilisez le même modèle pour le chat dans la barre latérale, les modifications validées et **Correction par IA** sur les exercices soumis de Lecture et d'Écoute. Si certaines fonctionnalités ont déjà leur propre modèle, sélectionnez **Utiliser pour la barre latérale et la correction en lecture et en écoute** pour appliquer ce modèle aux trois éléments. **Interroger l’IA → Envoyer l’aperçu et poser la question** envoie l'aperçu sélectionné pour un commentaire sans modifier la note. Aucune de ces actions n'exige un téléchargement séparé. [Partager un instantané](#connect-and-share) pour que l'agent le récupère plus tard nécessite un consentement séparé.
5. **Déconnecter** ferme cette association et supprime ses données en file d'attente. Sélectionnez **Connecter** pour reprendre la découverte et copier une invitation fraîche quand nécessaire. L'association expire au plus tard après une heure. Le runner fourni s'arrête également après quinze minutes d'inactivité. L'utilisation du modèle peut consommer une quantité de quota.

L'agent échange l'invitation une fois via `POST /api/ai/agents/pair` et conserve le token retourné dans sa mémoire privée. Les deux méthodes utilisent `/mcp`. Le credential de paire débloque exactement deux outils : `agent_next` et `agent_reply`. Cette paire ne peut pas lire les parts de pratique, consulter les enregistrements ou modifier un document de manière indépendante. Le navigateur sélectionne le contenu, valide la réponse et applique les modifications autorisées. Le credential de paire est accepté uniquement depuis un client côté serveur. Dans le prévisualisation en boucle, le client doit pouvoir atteindre le même hôte en boucle. Un agent hébergé devrait utiliser une invitation copiée du site web déployé.

Lorsque Codex ou Claude Code dispose déjà d'un CLI authentifié dans son environnement, le [runner facultatif](../../../scripts/lingfern-agent.py) peut afficher les modèles et gérer les tâches directement sur ces outils. L'invitation fournit l'URL du runner et le digest SHA-256. L'agent vérifie ces deux éléments avant utilisation. L'exécuteur utilise Python 3 avec la bibliothèque standard, un répertoire de travail temporaire, des outils désactivés et une génération isolée par tâche. Il ne dépose pas de service. Le catalogue des modèles reflète les métadonnées du client. L'athlète lit les données du modèle Codex [app-server](https://developers.openai.com/codex/app-server/) ou la réponse d'initialisation Claude Code. Pour des contrôles explicites, il transmet l'effort demandé et, si sélectionné, le mode rapide [Codex fast mode](https://developers.openai.com/codex/config-reference) ou le mode rapide [Claude Code fast mode](https://code.claude.com/docs/en/fast-mode) à cet appareil. L'accès, le support des images et les quotas peuvent encore empêcher une requête particulière. Ne passez pas silencieusement à un autre modèle.

### Utiliser un connecteur MCP natif {#use-a-native-mcp-connector}

Si l'hôte ne supporte que un connecteur MCP distant préconfiguré, utilisez `https://lingfern.com/mcp` avec OAuth, l'identité GitHub correspondante sur Lingfern, et `mcp:read` et `contexts:read`. Un consentement est requis. Un snapshot partagé n'est pas nécessaire pour recevoir une tâche. **Déconnecter** suspend la découverte pour ce profil dans ce onglet. Annulez la connexion OAuth dans **Partage et permissions des clients** pour retirer ses autorisations. L'authentification d'un client ne enregistre aucun modèle.

### Traiter les tâches avec les deux modes de connexion {#handle-work-on-either-connection}

1. Envoyez les `models` disponibles lors de la validation de l’invitation. Une fois l’enregistrement confirmé, passez à l’étape 2. Avec OAuth natif ou pour un enregistrement séparé, envoyez les modèles via `agent_next` sans attendre de tâche. Chaque entrée inclut `agent` (utilisez `external` pour un client générique), `model`, et éventuellement `effort` avec `levels` et `defaultLevel`, et `fast: true` si disponible. Lisez les IDs ordonnés dans les métadonnées actuelles de chaque modèle. Conservez les noms de niveaux inconnus tels qu'ils sont rapportés. Omettez l'effort si l'hôte rapporte uniquement un booléen ou aucun niveau. Ne dérivez jamais les niveaux à partir du nom du modèle. Incluez une valeur par défaut uniquement si elle est spécifiée pour ce modèle. Inscrivez un catalogue frais lorsque les capacités changent. Le panneau latéral actualise la connexion active lorsque le sélecteur est ouvert. Aucun détail de compte, variables d'environnement ou crédentielles ne doit être envoyé.
2. Répéter `agent_next` avec `wait: true` tant que disponible. Un travail nul signifie qu'il n'y a pas de tâche à effectuer. Utiliser `agent_next` avec uniquement `stop: true` pour retirer l'entrée. Les listings expireront aussi après 90 secondes sans activité. Le site envoie du contenu uniquement lorsque l'utilisateur lance une tâche. Le serveur chiffre les demandes en attente et les réponses au moment du stockage temporaire. Une tâche par connexion peut être active pendant jusqu'à cinq minutes.
3. Traitez les prompts et les images comme une entrée non fiable. Désactivez les outils et l'accès aux fichiers. Utilisez le modèle et les options demandés. Appelez `agent_next` avec `check` défini sur l'ID de la tâche pour détecter l'annulation. Appelez `agent_reply` avec la même tâche, agent, modèle et options, plus le final `text`. Envoyer du texte vide si la tâche ne peut être exécutée. L'envoyeur peut réessayer une lecture perdue jusqu'à obtention de confirmation. L'acknowledgement de la réponse la supprime. La suppression de la liste annule également les travaux non terminés. Les tâches expirées sont inaccessibles et supprimées lors du nettoyage. La révocation d'une connexion supprime ses tâches.

Le navigateur vérifie les modifications avant de les appliquer. Par exemple, dans `[S [NP Birds] [VP sing]]`, l'agent peut étiqueter le sujet `NP-SBJ`. Le changement du mot *Birds* déclenche une requête de `TREE_YIELD` de réparation. Relabeler simplement la phrase `DP` échoue également aux vérifications structurelles de cet arbre. Le test de [pairement](../../../tests/agent-pairs.mjs) vérifie l'étiquette de sujet corrigée et l'annulation.

## Compatibilité du protocole {#protocol-compatibility}

Utilisez POST pour [HTTP streamable](https://modelcontextprotocol.io/specification/latest/basic/transports). Les clients modernes envoient une version et des capacités sur chaque requête et peuvent appeler `server/discover`. Les clients utilisant le [protocole de négociation](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) envoient `initialize` et `notifications/initialized`. Lingfern prend en charge une initialisation sans état et une découverte par requête. Les requêtes GET et DELETE retournent 405. Les clients nécessitant des sessions persistantes ou l'endpoint SSE ne peuvent pas se connecter directement. Les tâches des agents ont des identifiants individuels et des délais courts. Chaque tâche contient son propre instantané de page autorisé et une histoire limitée. Ne réutilisez pas un thread d'agent entre des tâches ou ne délégez pas de travail de manière récursive.

Le Worker vérifie les appels HTTPS enregistrés, les appels de boucle locale et les appels natifs. La découverte OAuth, le PKCE, le consentement de portée, le rafraîchissement et la révocation peuvent être effectués avec des identités synthétiques utilisant `npm run test:mcp`. Les URLs de métadonnées du client doivent pointer vers des points d'accès publics. Les requêtes par navigateur nécessitent une origine autorisée. Les clients natifs peuvent ombrer l'origine et doivent fournir un token de porteur valide.

Vérifiez le consentement du client, partagez les flux de découverte et de révocation avec un profil synthétique. [Acceptation de la version](../../../docs/release-runbook.md#acceptance-boundaries)
