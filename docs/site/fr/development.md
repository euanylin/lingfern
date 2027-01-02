---
title: "Développement local et vérification de Lingfern"
description: "Lancez un aperçu local, vérifiez le site compilé et diagnostiquez les problèmes de chargement ou de conversion des documents en environnement de développement."
---

## Aperçu local {#local-preview}

Suivez les [étapes de configuration](../../../README.md#readme-development) pour compiler le site et ouvrir la page [Aujourd’hui](http://127.0.0.1:8787/today) en local. Utilisez la version de Node.js indiquée dans [`.nvmrc`](../../../.nvmrc) et exécutez les commandes à la racine du dépôt. Utilisez des profils fictifs pour les tests.

Pour voir les modifications en temps réel, exécutez `npm run dev` dans un deuxième terminal. Vite transmet les requêtes API, MCP et OAuth au Worker sur `127.0.0.1:8787`. Chaque port a ses propres profils locaux. Si la connexion via GitHub est configurée, elle vous ramène au port 8787.

Pour envoyer des requêtes à l’IA ou associer un agent, ouvrez l’application sur `127.0.0.1` via le port 8787 ou 5173. Lorsque Playwright est en cours d’exécution, réservez le port 5173 au serveur de test et utilisez `npm run dev -- --port 5197 --strictPort` uniquement pour prévisualiser l’interface.

Dans l’aperçu local par défaut, une requête vers `/api/session` renvoie le code HTTP 503 avec `AUTH_NOT_CONFIGURED`. [Les tests du Worker](../../../scripts/check-worker.mjs) vérifient cette réponse. Les profils locaux et les pages « Aujourd’hui » et « À propos » restent accessibles. Exécutez `npm run test:mcp` pour tester le client et l’association en environnement isolé.

## Vérifications {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

La [sélection des tests](../../../scripts/local-check.mjs) repose sur les chemins modifiés hors commit. Utilisez `--full` pour inclure les changements déjà validés dans Git, `--browser` pour tester les interactions et `--serial` pour limiter Vitest et Playwright à un processus de travail chacun. Le lanceur de tests intégré à Node conserve ses propres réglages de parallélisme. La vérification locale complète couvre l’analyse statique, les tests portables, la validation de l’export des sources, la compilation, la vérification des fichiers distribués, une simulation du déploiement et un Worker isolé. Elle ne publie rien.

Les tests de préparation des ressources utilisent la bibliothèque standard de Python. Si `python3` est indisponible, les contrôles qui nécessitent Python sont ignorés. Lancez les scripts de vérification avec `python3 -E`, sans `-O` ni `-OO`, pour que les assertions restent actives même si `PYTHONOPTIMIZE` est définie.

| Vérifications distinctes | Quand les utiliser |
| --- | --- |
| `npm run check:repo` | Vérifiez les liens, les commandes et les libellés de la documentation. Ce contrôle peut précéder `npm ci`. |
| `npm run check:workflow` | Installez les dépendances avec `npm ci`, puis testez les modifications des procédures de sauvegarde, de vérification et de publication. |
| `npm run test:source-evidence` | Vérifiez la préparation des contenus à l’aide des originaux conservés en dehors du dépôt public. |
| `npm run test:worker -- --isolated` | Démarrer un Worker local temporaire à l'aide du site généré, vérifier les routes publiques et privées et confirmer les fichiers ZIP des ressources sans utiliser le port de prévisualisation. |
| `npm run test:worker` · `npm run test:first-screen` | Comparez l’aperçu du port 8787 à `dist` et mesurez le chargement de la page « Aujourd’hui » dans un contexte Chrome distinct pour chacune des 14 langues. |
| `npm run test:sync` · `npm run test:mcp` | Testez la synchronisation et MCP avec un Worker local, des bases de données D1 temporaires et des fournisseurs simulés. Ajoutez `-- --check-share-expiry` au test MCP pour vérifier l’expiration du partage. |
| `npm run worker:types -- --check` | Après une modification de la configuration du Worker ou du Wrangler |
| `npm run test:e2e -- tests/browser/writing` | Testez les fonctions de rédaction avec l’aperçu du site compilé sur le port 8787 et le serveur de données de test sur le port 5173. |
| `npm run test:offline` · `npm run test:update` | Fixtures en mode hors ligne et récupération de mise à jour. Pour comparer une version antérieure, utiliser `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

La suite complète de tests locaux dans le navigateur nécessite Chrome et le moteur WebKit de Playwright. Installez WebKit avec `npx playwright install webkit`. Compilez le site avant de lancer `npm run test:e2e`. Les tests peuvent réutiliser un aperçu en cours sur le port 8787 et un serveur **test-fixtures** sur le port 5173. Un serveur Vite classique sur le port 5173 fournit des données différentes. Gardez la même compilation pendant les tests. Exécutez `npm run test:offline` séparément en laissant le port 8788 libre. Chaque copie locale du projet conserve les données des tests dans le navigateur et hors ligne dans son propre dossier `output/test-fixtures`.

Utilisez `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` avec une compilation antérieure distincte incluant les paramètres de modèle partagé et de MCP. Cela active une mise à jour réelle d'un service worker dans un profil de navigateur temporaire, vérifie la clé chiffrée, les choix de modèle global et de lecture, ainsi que l'endpoint MCP en mode hors ligne, puis teste la clé récupérée contre une réponse synthétique.

### Fichiers de production {#production-bundles}

Exécutez `npm run build` puis `npm run check:dist`. Le [contrôle des ressources](../../../scripts/check-dist.mjs) vérifie le service worker et les fichiers publics. Dans `dist/assets`, chaque fichier JavaScript est limité à 500 000 octets, y compris les workers de module et les fichiers dédiés aux diagrammes. Le [regroupement des modules](../../../scripts/build-chunks.ts) permet de charger à la demande les données de chaque fonction et le code de l’éditeur. Le [découpage des moteurs](../../../scripts/bundle-modules.ts) gère les dépendances ESM préempaquetées. Après toute modification de ces dépendances, testez dans l’aperçu du site compilé la modification de documents Word, l’importation de PDF et la récupération hors ligne.

Si la mise à jour des paquets à télécharger est interrompue, conservez `content/resource-packs.json.retiring.tmp` et relancez `npm run packs:build` avec les mêmes fichiers d’entrée. Si une archive ZIP absente du catalogue bloque la mise à jour, vérifiez son origine avant de la déplacer.

### Guides et page « About » {#guides-and-about}

Le [guide en anglais](../../../README.md) et ses 13 traductions dans `docs/README.*.md` partagent les mêmes ancres et liens publics. Le guide en chinois simplifié utilise `zh-CN` dans le nom du fichier et `zh-Hans` dans les [textes de l’interface](../../../src/locales/zh-Hans/messages.json). Reprenez les libellés des commandes dans chaque langue. Vérifiez les liens, les commandes et les libellés avec `npm run check:repo`.

La page [À propos](../../../src/app/About.tsx) affiche le même [texte anglais](../../../src/app/aboutCopy.ts) dans toutes les langues. Le lien de retour et les [métadonnées](../../../src/shared/seo.ts) suivent la langue de l’interface. Vérifiez le [catalogue des crédits](../../../content/about-credits.json) avec les mentions des sources. Les changements de cette page, des crédits, d’une notice distribuée ou d’un fichier `seo.json` concernent le site compilé. Après la compilation, exécutez `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` et `npm run test:e2e -- tests/browser/about`. Incluez les [tests hors connexion](../../../tests/offline/about.spec.ts) pour les liens de licence locaux.

L’[index des dépendances indirectes](../../../content/about-packages.json) est établi à partir des cartes de correspondance du code source de la compilation pour navigateur et des modules qui fournissent du code au service worker et au serveur. Après la compilation, exécutez `node scripts/about-packages.mjs` pour comparer l’index. Si les dépendances changent, exécutez `node scripts/about-packages.mjs --write`, examinez les différences et recompilez le site. Le [script d’audit](../../../scripts/about-packages.mjs) conserve une notice distincte pour chaque copie intégrée d’un même paquet. Vérifiez séparément les composants WebAssembly, les polices, les données et les icônes intégrés à l’aide de leurs notices respectives.

### Maintenance du site de documentation {#documentation-site}

Le catalogue public se trouve dans `docs/site/catalogue.json`. Ajoutez chaque tutoriel en Markdown dans chaque dossier `docs/site/<locale>`. Indiquez `title` et `description` dans les métadonnées en tête de fichier. Gardez les mêmes identifiants d’article et de section, comme `{#check}`, dans toutes les langues. Utilisez des données fictives pour les captures de `public/docs-media`. Excluez les données privées, les archives de travail et les sources à diffusion restreinte.

Mettez à jour chaque référence et ses traductions ensemble. Vérifiez les liens, le code et les exemples avant de modifier l’empreinte SHA-256 `digest` du fichier source et la date `updated`. Exécutez `npm run build` puis `npm run test:worker -- --isolated`. Sur `/docs`, testez la langue du navigateur et le choix manuel. Vérifiez qu’un article reste lisible sans JavaScript et que les liens de section fonctionnent après actualisation.

Pour un paquet de modèles, gardez la notice fournie comme `source` et omettez `original`. Chaque langue, y compris l’anglais, dispose de sa propre édition de lecture. Modifier la notice changerait l’empreinte du paquet.

### Requêtes de l’assistant {#assistant-requests}

Écriture, arborescences de structure, création de compagnons et évaluation de pratiques partagent le [sélecteur de modèle](../../../src/app/api/AssistantModels.tsx). Pour les modèles API, les quatre routes de l’assistant laissent au fournisseur le choix des limites de sortie facultatives. Anthropic Messages nécessite `max_tokens`. Le Worker utilise la valeur du catalogue de modèles, interroge le fournisseur au sujet du modèle si nécessaire et ne retient 8192 que si ni le catalogue ni la requête ne fournissent de valeur. Le client annule une requête après cinq minutes sans données. Les flux actifs n'ont pas de limite de temps globale. Les réponses mises en mémoire tampon, les événements et les arguments des outils restent soumis à des limites de mémoire individuelles. Si le fournisseur interrompt la génération à la limite de longueur, relancez la requête manuellement.

Exécutez `node tests/assistant-worker.mjs` à partir du répertoire racine. Le [test local Worker](../../../tests/assistant-worker.mjs) intercepte toutes les requêtes aux services en amont. Il couvre les quatre routes d’IA, dont Responses, ainsi qu'un serveur d'outil SDK, la correspondance exacte avec la liste des adresses autorisées, des réponses au format JSON et en flux, les caractères Unicode répartis sur plusieurs blocs, les erreurs des fournisseurs, le mécanisme de repli en cas d’indisponibilité des outils et les requêtes simultanées. Il n'exige pas de clés ni de prévisualisation. Exécutez les tests dans le navigateur pour vérifier le fonctionnement des documents, des arbres, des compagnons et de l’évaluation.

L’[appairage web](../../../worker/agentPairs.ts) et les [clients OAuth](../../../docs/mcp-clients.md#use-a-native-mcp-connector) utilisent la même [implémentation de la file de tâches](../../../worker/agents.ts) avec des tables et des autorisations distinctes. Un code à usage unique désigne seulement le destinataire de tâches. Le navigateur doit présenter le cookie HttpOnly de même origine et appartenir au groupe de l’onglet et du profil concernés. Le Worker calcule les empreintes de l’invitation, du jeton Bearer du client et de la preuve du navigateur avant de les stocker. Les corps des tâches en attente et les réponses utilisent AES-GCM avec comme données supplémentaires l’identifiant du destinataire, l'identifiant de la tâche et la direction. Chaque file d'attente accepte une seule tâche non expirée. La prise en charge d’une tâche modifie son état de façon atomique. Une opération groupée [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) enregistre ensemble l’état de la file et les fragments chiffrés. L’accusé de réception efface ces fragments. [Prérequis du déploiement](../../../worker/identity-setup.md#writing-mcp-connections)

Une fois le site compilé, exécutez `npm run test:mcp` pour tester OAuth, l’association depuis le site, la validation des options, la remise des réponses et l’annulation. Le [test en navigateur isolé](../../../tests/agent-pairs.mjs) intercepte toutes les requêtes vers l’origine publique et exécute le [code de configuration](../../../docs/lingfern-agent.en.md) de confiance avec un agent simulé. Le [test de l’adaptateur en ligne de commande](../../../tests/browser/agent-pairing.spec.ts) utilise `python3` et des exécutables de test dans un PATH privé. Aucun de ces tests ne prouve l’accès à un modèle externe. Le [serveur d’application Codex](https://developers.openai.com/codex/app-server) fournit les métadonnées. La génération passe par [Codex exec](https://developers.openai.com/codex/cli/reference) ou par le [mode d’impression de Claude Code](https://code.claude.com/docs/en/cli-reference) uniquement si l’agent concerné lance l’utilitaire facultatif. Ne passez ni les données des tâches ni les images en arguments de processus.

La [gestion des requêtes](../../../src/app/api/request.ts) et la [validation](../../../src/app/api/turn.ts) reprennent les mécanismes d’annulation et de correction du [module de conversation de Vercel](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) et de son [analyseur d’appels d’outils](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). Une requête annulée ou remplacée ne peut pas terminer un échange ultérieur. Une erreur de validation peut déclencher une seule correction. Une interruption du transport met fin à l’échange.

Le [décodeur commun](../../../src/shared/providerStream.ts) vérifie que la réponse est complète avant de renvoyer une action. Si un protocole en amont change, comparez le [traitement des choix par OpenAI](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), les [blocs de contenu Anthropic](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) et le [traitement des lignes par eventsource-parser](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). L’éditeur vérifie aussi la cible et la révision avant l’enregistrement.

La découverte du catalogue suit la pagination [Claude](https://platform.claude.com/docs/en/api/models/list) et les tokens de page [Gemini](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) sur l'URL du fournisseur d'origine. Les passerelles personnalisées peuvent fournir une liste, `data` ou `models`. La découverte ne suit jamais une URL fournie par le serveur.

Le [proxy de sortie](../../../worker/externalMcp.ts) implémente un sous-ensemble limité de [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). Il effectue une découverte moderne séparément de l'[initialisation et de la gestion de session héritées](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Le navigateur n'utilise pas de token de serveur persistant. Le [SDK officiel](https://github.com/modelcontextprotocol/typescript-sdk) gère le trafic entrant MCP et fournit un serveur de test. Son [validateur de navigateur](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) vérifie les entrées et les sorties structurées dans un worker web limité en temps. Les dialectes inconnus ou les références non résolues bloquent l'exécution ou le partage des résultats. `tests/mcp-transport.test.ts` couvre l'adaptateur et `tests/browser/assistant-runtime.spec.ts` teste l'interface utilisateur avec un serveur SDK local et un modèle synthétique.

Le [planificateur](../../../src/app/api/toolLoop.ts) tient un registre par tour. Chat Completions, Messages, Responses et Gemini renvoient les résultats admissibles des outils natifs avec l’identifiant de l’appel. Pour un plan textuel ou un appel sans identifiant du fournisseur, une requête distincte reprend les éléments approuvés. Si le protocole de raisonnement exige un état privé, l’adaptateur lance une nouvelle requête avec les éléments vérifiés. L’adaptateur Responses demande de désactiver le stockage et lit la sortie complète à la fin de la réponse. Les [tests du planificateur](../../../tests/provider-runtime.test.ts) couvrent les arguments fragmentés, les destinataires non valides, les appels en double, l’annulation et les lectures interrompues. Les actions sur la page restent distinctes de la planification et font l’objet de leurs propres contrôles de validité et de révision.

### Compagnon de la page Aujourd’hui {#todays-companion}

Utilisez `node scripts/growth-resources.mjs --check` pour comparer le [format et les exemples](../../../docs/growth.md) avec le schéma utilisé à l’exécution et les dessins intégrés. Pour les mettre à jour, exécutez `node scripts/growth-resources.mjs --overview`. Le script présente aussi 40 créations à quatre stades de croissance dans `output/playwright/growth/overview.html` et sur trois planches PNG, avec deux exemples ZIP importables et un prompt d'exemple de production. Il utilise Chrome isolé et des données synthétiques.

Pour des vérifications ciblées, exécutez `npx vitest run tests/growth*.test.ts` et `npm run test:e2e -- tests/browser/growth`. Le kit hors ligne permet de tester la récupération d'œuvres et d'images. Utilisez un stub de modèle local pour les tests de création, d'annulation et de réessai. Testez l’archive du profil et les allers-retours de synchronisation séparément du format portable des créations.

### Scénarios reproductibles de mise à jour {#repeatable-update-matrix}

Enregistrez les entrées réelles des deux builds, chacun provenant d'un checkout distinct avec son propre fichier de verrouillage. Utilisez le [runneur de matrice](../../../tests/sw-update-matrix.mjs) du candidat si un checkout plus ancien ne le possède pas.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Si les quatre modules chargés à la demande (Dictionary, TreeDiagram, IpaChart et GrammarLookup) ont les mêmes empreintes dans la compilation précédente et la candidate, enregistrez une autre compilation antérieure dont au moins une empreinte diffère. Passez son chemin en second argument pour tester l’onglet resté ouvert. Sinon, le premier chemin suffit. Un service worker en attente issu de la même compilation ne démontre pas la reprise entre deux compilations.

## Convertir des documents Word en local {#local-word-conversion}

L'adaptateur macOS facultatif exécute des convertisseurs avec l'accès réseau désactivé par `sandbox-exec`. Mettez `pandoc` sur `PATH`, ajoutez `soffice` pour l'entrée DOC ou la sortie DOC/PDF et `pdftotext` pour l'entrée PDF. Les PDF scannés nécessitent une couche de texte. Utilisez des formats distincts et une destination nouvelle. Le fichier d’entrée et le fichier de sortie sont limités chacun à 24 Mio. [Formats pris en charge dans le navigateur](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

Pour exporter un fichier DOC depuis le navigateur via LibreOffice, mettez `soffice` sur `PATH` et arrêtez la prévisualisation normale. Lancez ces commandes dans des terminaux séparés. Utilisez un profil synthétique lors de la validation de l'adaptateur.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

Ouvrez `http://127.0.0.1:8787` pour tester l’export au format DOC. Si le fichier DOCX généré dépasse 4 000 000 octets, Lingfern utilise son convertisseur intégré.

## Maintenance {#maintenance}

Pour les dépendances nouvelles, mettez à jour [les crédits de la page À propos](../../../content/about-credits.json), exécutez `npm run notices` et vérifiez `npx vitest run tests/aboutCredits.test.ts`. Vérifiez les liens vers les sources et les copies locales des licences dans le site généré. Documentez également les assets adaptés ainsi que les packages installés.

La [détection de la langue dans l’éditeur d’arbres](../../../src/shared/tree-language.ts) utilise en local le modèle ELD de taille extra-small. Vérifiez `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` lors du changement de détection ou de [sélection d'analyseur](../../../docs/tree-analyzers.md).

`npm run dictionary:index` génère les suggestions du dictionnaire, la table des formes fléchies et les index des catégories grammaticales. `npm run dictionary:check` les vérifie sans écrire de fichiers.

Générer à nouveau le lexique de l’analyseur syntaxique avec `npm run tree:lexicon`. Vérifier une extraction modifiée avec `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Les attaches ambigües et les catégories non résolues nécessitent un examen contextuel. [Reconstruction du modèle](../../../scripts/tree-neural/README.md) · [Paquets de ressources](../../../community-content.md#reference-resources)

[Restauration du code source](../../../docs/project-backups.md) · [Sauvegardes de profil](../../../README.md#readme-backup) · [Configuration d'identité](../../../worker/identity-setup.md) · [Mise à jour et récupération](../../../docs/release-runbook.md)
