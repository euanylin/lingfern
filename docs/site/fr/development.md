---
title: "Développement local et vérification de Lingfern"
description: "Lancez un aperçu local, vérifiez le site compilé et diagnostiquez les problèmes de chargement ou de conversion des documents en environnement de développement."
---

## Aperçu local {#local-preview}

Suivez les [commandes de configuration](../../../README.md#readme-development) pour un built [Aujourd’hui](http://127.0.0.1:8787/today). Utilisez Node.js depuis [`.nvmrc`](../../../.nvmrc) et exécutez les commandes au niveau de la racine du dépôt. Utilisez des profils synthétiques.

Pour le mode édition en temps réel, exécutez `npm run dev` dans un deuxième terminal. Vite proxye les requêtes API, MCP et OAuth vers le Worker situé à `127.0.0.1:8787`. Chaque port dispose d'un stockage de navigateur séparé. Pour éditer en parallèle avec Playwright, utilisez `npm run dev -- --port 5197 --strictPort` afin que le serveur de fixtures puisse utiliser 5173.

Dans le prévisualisation local par défaut, une requête vers `/api/session` retourne HTTP 503 avec `AUTH_NOT_CONFIGURED`. [Vérification des workers](../../../scripts/check-worker.mjs) confirment cette réponse. Les profils locaux, Today et About fonctionnent toujours. Utilisez `npm run test:mcp` pour les flux client isolé et de paire.

## Vérifications {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../../../scripts/local-check.mjs) utilise des chemins non commités. Utilisez `--full` pour inclure les modifications commitées, `--browser` pour couvrir les interactions et `--serial` pour limiter Vitest et Playwright à un worker seul. Le lanceur de tests intégré à Node conserve ses propres paramètres de concurrence. L'analyse locale complète exécute le linter, les tests portables, la validation d'exportation de la source, la compilation, les vérifications des assets, un essai de déploiement et un Worker isolé. Elle ne publie pas la compilation.

| Vérifications séparées | Quand utiliser |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Documentation avant l'installation des dépendances ou les modifications du workflow lui-même |
| `npm run test:source-evidence` | Préparation de la source avec des versions conservées en dehors du checkout public |
| `npm run test:worker -- --isolated` | Démarrer un Worker local temporaire à l'aide du site généré, vérifier les routes publiques et privées et confirmer les fichiers ZIP des ressources sans utiliser le port de prévisualisation. |
| `npm run test:worker` · `npm run test:first-screen` | Vérifiez la prévisualisation en cours sur 8787 par rapport à `dist` et mesurez Today dans des contextes Chrome frais pour tous les 14 langues. |
| `npm run test:sync` · `npm run test:mcp` | Exercez le Worker local, les bases de données temporaires D1 et les fournisseurs simulés. Ajoutez `-- --check-share-expiry` au test MCP pour vérifier l'expiration. |
| `npm run worker:types -- --check` | Après une modification de la configuration du Worker ou du Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Écriture contre la build actuelle. Laisser 5173 libre pour les fixtures de test |
| `npm run test:offline` · `npm run test:update` | Fixtures en mode hors ligne et récupération de mise à jour. Pour comparer une version antérieure, utiliser `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

L'ensemble complet de l'outil client nécessite Chrome et l'engine WebKit de Playwright. Installez-le avec `npx playwright install webkit`. Compilez avant de lancer `npm run test:e2e`. L'outil peut réutiliser un prévisualisation en cours sur 8787 ainsi qu'un serveur **test-fixtures** sur 5173. Un serveur Vite classique sur 5173 fournit des données différentes. Garantir la stabilité de la build pendant les tests. Exécuter `npm run test:offline` séparément avec le port 8788 libre.

Utilisez `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` avec une build distincte incluant les paramètres de modèle partagé et de MCP. Cela active une mise à jour réelle d'un service worker dans un profil de navigateur temporaire, vérifie la clé chiffrée, les choix de modèle global et de lecture, ainsi que l'endpoint MCP en mode hors ligne, puis teste la clé récupérée contre une réponse synthétique.

### Fichiers de production {#production-bundles}

Exécutez `npm run build` puis `npm run check:dist`. La vérification [du fichier](../../../scripts/check-dist.mjs) vérifie le service worker et les fichiers publics. La limite par défaut en JavaScript est de 500,000 octets par fichier dans `dist/assets`, y compris les workers de module. L'arrangement du diagramme, le parser et les blocs Graphviz ont respectivement une limite de 600,000, 680,000 et 850,000 octets. [Groupes de blocs](../../../scripts/build-chunks.ts) conservent les données de fonctionnalité et le code de l'éditeur derrière des imports lazy. [Division de l'engine](../../../scripts/bundle-modules.ts) gère les dépendances ESM préempaquetées. Après avoir modifié ces dépendances, effectuer l'exercice de modification de mot, d'importation PDF et de récupération hors ligne contre le prévisualisation générée.

### Guides et page « About » {#guides-and-about}

La [guilde anglaise](../../../README.md) et les guides traduits en 13 situés sous `docs/README.*.md` partagent des destinations communes. Le guide en chinois simplifié utilise `zh-CN` dans son nom de fichier et `zh-Hans` dans les [chaines d'interface](../../../src/locales/zh-Hans/messages.json). Associez les noms de contrôle à chaque locale. Exécutez `npm run check:repo` pour vérifier les liens, les commandes et les étiquettes.

[À propos](../../../src/app/About.tsx) affiche la même [copie anglaise](../../../src/app/aboutCopy.ts) dans tous les locaux. Le lien de retour et les [metadata](../../../src/shared/seo.ts) suivent la langue de l'interface. Vérifiez le [catalogue des crédits](../../../content/about-credits.json) ainsi que les mentions de source. Un changement dans About, ses crédits, une notification reçue ou un paramètre de langue `seo.json` affecte le site généré. Après la génération, exécutez `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` et `npm run test:e2e -- tests/browser/about`. Incluez les [vérifications en mode hors ligne](../../../tests/offline/about.spec.ts) pour les liens de licence locaux.

L'index du package [indirect](../../../content/about-packages.json) provient des cartes sources du build du navigateur et des modules dont les entrées contribuent du code au service worker et au serveur. Exécutez `node scripts/about-packages.mjs` après un build pour comparer l'index. Quand les dépendances changent, exécutez `node scripts/about-packages.mjs --write`, examinez la différence et rebuild. Le [script d’audit](../../../scripts/about-packages.mjs) conserve des informations distinctes pour les copies intégrées du même paquet. Il est donc nécessaire de vérifier séparément les éléments tels que les codes WebAssembly, les polices, les données et les icônes, en utilisant les informations fournies par les composants respectifs.

### Maintenance du site de documentation {#documentation-site}

Le catalogue public se trouve dans `docs/site/catalogue.json`. Ajoutez chaque tutoriel en Markdown dans chaque dossier `docs/site/<locale>`. Indiquez `title` et `description` dans les métadonnées en tête de fichier. Gardez les mêmes identifiants d’article et de section, comme `{#check}`, dans toutes les langues. Utilisez des données fictives pour les captures de `public/docs-media`. Excluez les données privées, les archives de travail et les sources à diffusion restreinte.

Mettez à jour chaque référence et ses traductions ensemble. Vérifiez les liens, le code et les exemples avant de modifier l’empreinte SHA-256 `digest` du fichier source et la date `updated`. Exécutez `npm run build` puis `npm run test:worker -- --isolated`. Sur `/docs`, testez la langue du navigateur et le choix manuel. Vérifiez qu’un article reste lisible sans JavaScript et que les liens de section fonctionnent après actualisation.

### Requêtes de l’assistant {#assistant-requests}

Écriture, arborescences de structure, création de compagnons et évaluation de pratiques partagent le [sélecteur de modèle](../../../src/app/api/AssistantModels.tsx). Pour les modèles API, les quatre routes d'assistant permettent aux fournisseurs de définir des limites d'output optionnelles. Anthropic Messages nécessite `max_tokens`. L'Worker utilise la valeur du catalogue de modèles, recherche le modèle quand nécessaire et recourt à 8192 uniquement s'il n'y a pas de valeur fournie par l'un des deux. Le client annule une requête après cinq minutes sans données. Les flux actifs n'ont pas de limite de temps globale. Les réponses, événements et arguments d'outils individuels conservent encore des garde-mémoire. Une interruption de longueur du fournisseur nécessite un retry manuel.

Exécutez `node tests/assistant-worker.mjs` à partir du répertoire racine. Le [test local Worker](../../../tests/assistant-worker.mjs) intercepte chaque requête vers le haut. Il couvre les quatre voies d'IA, y compris les réponses, ainsi qu'un serveur d'outil SDK, une liste d'autorisation précise, des réponses au format JSON et en flux, une séparation Unicode, les erreurs des fournisseurs, le recours aux outils et les demandes simultanées. Il n'exige pas de clés ni de prévisualisation. Utilisez les ensembles de navigateur pour le document, l'arborescence, le comportement de compagnon et d'évaluation.

L’[appairage web](../../../worker/agentPairs.ts) et les [clients OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) utilisent la même [file de tâches](../../../worker/agents.ts) avec des tables et des autorisations distinctes. Un code à usage unique désigne seulement le destinataire de tâches. Le navigateur doit présenter le cookie HttpOnly de même origine et appartenir au groupe de l’onglet et du profil concernés. Le Worker hachage l'invitation, le token du client et la preuve du navigateur avant de les stocker. Les corps des tâches en attente et les réponses utilisent AES-GCM avec comme données supplémentaires l'adresse du destinataire, l'identifiant de la tâche et la direction. Chaque file d'attente accepte une seule tâche non expirée. Un revendication change son état de manière atomique. Un batch [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) committe l'état de la file et les parties chiffrées ensemble. L'acknowledgement efface ses parties chiffrées. [Prérequis pour la déployment](../../../worker/identity-setup.md#writing-mcp-connections)

Exécutez `npm run test:mcp` avec un site construit pour tester OAuth, la paire de site, la validation des options, la livraison des réponses et l'annulation. Le [test de navigateur isolé](../../../tests/agent-pairs.mjs) intercepte toutes les requêtes vers l'origine publique et exécute le [code de configuration fiable](../../../docs/lingfern-agent.en.md) avec un agent simulé. L'adaptateur [CLI test](../../../tests/browser/agent-pairing.spec.ts) utilise Python 3 avec des exécutables synthétiques sur un PATH privé. Aucun de ces éléments ne prouve l'accès à un modèle externe. Le serveur [Codex app](https://developers.openai.com/codex/app-server) fournit des métadonnées. La génération utilise [Codex exec](https://developers.openai.com/codex/cli/reference) ou [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) uniquement lorsque l'agent correspondant exécute l'helper optionnel. Ne pas inclure les données de tâche ni d'image dans les arguments du processus.

[Demander la propriété](../../../src/app/api/request.ts) et [validation](../../../src/app/api/turn.ts) suivent les modèles de cancellation et de réparation dans le [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) et le [parser d'outil](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) de Vercel. Une demande annulée ou remplacée ne peut pas terminer un tour ultérieur. Une erreur de validation peut déclencher une correction. Une interruption de transport termine le tour.

Le décodeur [shared decoder](../../../src/shared/providerStream.ts) vérifie la complétion avant de retourner une action. Pour les modifications du protocole en aval, comparez le traitement de la sélection [OpenAI choice handling](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), les blocs de contenu [Anthropic content blocks](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) et le traitement des lignes dans [eventsource-parser line handling](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). L'éditeur vérifie toujours la cible et la révision avant de sauvegarder.

La découverte du catalogue suit la pagination [Claude](https://platform.claude.com/docs/en/api/models/list) et les tokens de page [Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) sur l'URL du fournisseur d'origine. Les passerelles personnalisées peuvent fournir une liste, `data` ou `models`. La découverte ne suit jamais une URL fournie par le serveur.

Le [proxy de sortie](../../../worker/externalMcp.ts) implémente un sous-ensemble limité de [HTTP Streamable](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Il effectue une découverte moderne séparément de l'[initialisation et de la gestion de session héritées](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Le navigateur n'utilise pas de token de serveur persistant. L'[SDK officiel](https://github.com/modelcontextprotocol/typescript-sdk) gère le trafic entrant MCP et fournit un serveur de test. Son [validateur de navigateur](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) vérifie les entrées et les sorties structurées dans un worker web limité en temps. Les dialectes inconnus et les références non résolues bloquent l'exécution ou le partage des résultats. `tests/mcp-transport.test.ts` couvre l'adaptateur et `tests/browser/assistant-runtime.spec.ts` teste l'interface utilisateur avec un serveur SDK local et un modèle synthétique.

Le [planner](../../../src/app/api/toolLoop.ts) dispose d'un registre par tour. Les Chat Completions, les Messages, les Réponses et les résultats des outils natifs rejetés par Gemini sont envoyés par ID de appel. Les plans de texte et les ID de fournisseurs omis utilisent un autre passage avec preuve approuvée. Pour les protocoles de raisonnement nécessitant un état privé, l'adaptateur effectue une passe supplémentaire avec les preuves revues. L'adaptateur Responses ne demande pas de stockage et lit l'état final du snapshot. Les [tests du planificateur](../../../tests/provider-runtime.test.ts) couvrent les arguments divisés, les destinataires invalides, les appels dupliqués, la cancellation et les lectures interrompues. Une action de page reste séparée du planification et subit ses propres vérifications et contrôles de révision.

### Compagnon de la page Aujourd’hui {#todays-companion}

Utilisez `node scripts/growth-resources.mjs --check` pour comparer le [format et les exemples](../../../docs/growth.md) avec le schéma en temps réel et les dessins intégrés. Pour les mettre à jour, exécutez `node scripts/growth-resources.mjs --overview`. Cela génère également les designs 40 aux quatre points de croissance vers `output/playwright/growth/overview.html` et trois feuilles PNG, avec deux exemples ZIP importables et un prompt d'exemple de production. Il utilise Chrome isolé et des données synthétiques.

Pour des vérifications ciblées, exécutez `npx vitest run tests/growth*.test.ts` et `npm run test:e2e -- tests/browser/growth`. Le kit hors ligne permet de tester la récupération d'œuvres et d'images. Utilisez un stub de modèle local pour les tests de création, d'annulation et de réessai. Analysez l'archive du profil et les synchronisations en circuits séparément du format de travail portatif.

### Scénarios reproductibles de mise à jour {#repeatable-update-matrix}

Enregistrez les entrées réelles des deux builds, chacun provenant d'un checkout distinct avec son propre fichier de verrouillage. Utilisez le [runneur de matrice](../../../tests/sw-update-matrix.mjs) du candidat si un checkout plus ancien ne le possède pas.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Fournir un prédécesseur de onglet conservé uniquement lorsque la build précédente partage les quatre chunks lazy (Dictionnaire, TreeDiagram, IpaChart et GrammarLookup) avec le candidat. Les travailleurs en attente de même version ne peuvent pas démontrer la récupération inter-version.

## Convertir des documents Word en local {#local-word-conversion}

L'adaptateur macOS facultatif exécute des convertisseurs avec l'accès réseau désactivé par `sandbox-exec`. Mettez `pandoc` sur `PATH`, ajoutez `soffice` pour l'entrée DOC ou la sortie DOC/PDF et `pdftotext` pour l'entrée PDF. Les PDFscannés nécessitent une couche de texte. Utilisez des formats distincts et une destination nouvelle. L'entrée et la sortie doivent chacune être inférieures à 24 Mo. [Soutien du format navigateur](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Pour l'export vers le navigateur via LibreOffice, mettez `soffice` sur `PATH` et arrêtez la prévisualisation normale. Lancez ces commandes dans des terminaux séparés. Utilisez un profil synthétique lors de la validation de l'adaptateur.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Maintenance {#maintenance}

Pour les dépendances nouvelles, mettez à jour [À propos des crédits](../../../content/about-credits.json), exécutez `npm run notices` et vérifiez `npx vitest run tests/aboutCredits.test.ts`. Vérifiez les liens vers les sources et les copies locales des licences dans le site généré. Documentez également les assets adaptés ainsi que les packages installés.

[Détection de langue par arbre](../../../src/shared/tree-language.ts) utilise un modèle ELD de taille extra-petite localement. Vérifiez `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` lors du changement de détection ou de [sélection d'analyseur](../../../docs/tree-analyzers.md).

Générer à nouveau le lexique arborescent avec `npm run tree:lexicon`. Vérifier une extraction modifiée avec `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Les attaches ambigües et les catégories non résolues nécessitent un examen contextuel. [Reconstruction du modèle](../../../scripts/tree-neural/README.md) · [Paquets de ressources](../../../community-content.md#reference-resources)

[Récupération de la source](../../../docs/project-backups.md) · [Sauvegardes de profil](../../../README.md#readme-backup) · [Configuration d'identité](../../../worker/identity-setup.md) · [Mise à jour et récupération](../../../docs/release-runbook.md)
