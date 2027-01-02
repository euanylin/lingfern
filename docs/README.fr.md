<a id="readme-top"></a>

# Lingfern

**[Site web ↗](https://lingfern.com)** · **[Documentation ↗](https://lingfern.com/docs)**<br>
[Développement](#readme-development) · [Licences](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>Langues</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern permet de pratiquer l’anglais, d’analyser des mots et des phrases et de rédiger dans un navigateur. Pour les apprenants de 16 ans et plus qui visent les niveaux A1 à C2, l’application crée des exercices de lecture et d’écoute sur l’appareil à partir de textes et d’enregistrements. Téléchargez les ressources nécessaires pour étudier hors ligne sans compte.

- **[Aujourd’hui](https://lingfern.com/today)** · Réglez séparément les niveaux de lecture et d’écoute. Travaillez une compétence ou les deux, relisez vos réponses ou reprenez un exercice.
- **[Bibliothèque](https://lingfern.com/library)** · Consultez les définitions et les usages en anglais. Comparez les sons de deux langues parmi les 13 du tableau phonétique IPA.
- **[Arbre de structure](https://lingfern.com/library/trees)** · Explorez la syntaxe anglaise avec sept représentations et la formation des mots dans 26 langues. Modifiez un arbre et exportez-le en JSON, SVG, PDF ou LaTeX.
- **[Rédaction](https://lingfern.com/writing)** · Modifiez des fichiers DOCX et Markdown dans le même éditeur paginé. Restaurez une version antérieure ou importez le texte d’un PDF.

Le navigateur conserve vos brouillons et votre historique d’apprentissage. La [synchronisation GitHub](#readme-sync) facultative utilise un dépôt privé dédié sous votre contrôle. Pour obtenir un avis de l’IA, configurez une API ou associez un [agent externe](#readme-agents) via MCP.

<details>
<summary>Arbre syntaxique et brouillon</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/fr/syntax-dark.webp">
  <img src="../public/docs-media/fr/syntax.webp" width="760" alt="Arbre de constituants de The birds sing. où The et birds sont réunis sous la même branche">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/fr/word-dark.webp">
  <img src="../public/docs-media/fr/word.webp" width="760" alt="La barre de mise en forme au-dessus du texte A walk by the river dans l’éditeur paginé">
</picture>

</details>

<details>
<summary>Code source et vérifications locales</summary>

L’interface [`src/app`](../src/app) utilise React et TypeScript. [`src/core`](../src/core) génère les exercices, [`src/data`](../src/data) enregistre les profils dans IndexedDB et [`src/sw.ts`](../src/sw.ts) permet la consultation hors ligne. [`worker`](../worker) gère la connexion, la synchronisation et les requêtes d’IA.

Vérifiez les liens et les commandes avec `npm run check:repo`. Après la [compilation locale](#readme-development), lancez `npm run test:worker -- --isolated` pour contrôler les routes et les ressources dans un Worker isolé.

</details>

<a id="readme-contents"></a>

<details>
<summary>Sommaire</summary>

1. [Démarrer](#readme-start)
2. [Entraînement et test](#readme-practice)
3. [Lecture et commandes audio](#readme-workspace)
4. [Historique et progression](#readme-history)
5. [Bibliothèque](#readme-library)
   - [Arbre de structure](#readme-syntax-tree)
6. [Téléchargements hors ligne et import de ZIP](#readme-offline)
7. [Profils et sauvegardes](#readme-backup)
8. [Synchronisation GitHub automatique](#readme-sync)
9. [Rédaction, IA et MCP](#readme-ai)
   - [Clés API et modèles](#readme-keys)
   - [Agents externes et correction](#readme-agents)
   - [Outils MCP et partage](#readme-tools)
10. [Langue et apparence](#readme-preferences)
11. [Données et confidentialité](#readme-privacy)
12. [Exécution locale et contributions](#readme-development)
13. [Licences et crédits](#readme-license)

</details>

<a id="readme-start"></a>

## Démarrer

1. Ouvrez [Lingfern](https://lingfern.com) et suivez la présentation. Choisissez la langue, votre objectif et vos centres d’intérêt. Réglez séparément les niveaux de départ en lecture et en écoute. Vous pouvez ignorer les choix facultatifs. Terminez par **Enregistrer et aller à Aujourd’hui**.
2. Dans [Aujourd’hui](https://lingfern.com/today), sélectionnez **Lecture**, **Écoute** ou **Entraînement combiné**. Dans l’aperçu, choisissez **Entraînement** ou **Test**. L’entraînement combiné commence par la lecture, puis passe à l’écoute. Les deux séances sont enregistrées et liées.
3. La [Bibliothèque](https://lingfern.com/library) regroupe recherches et téléchargements ; les [Paramètres](https://lingfern.com/settings), préférences, profils et connexions facultatives.

Par défaut, la [documentation](https://lingfern.com/docs) utilise l’option **Langue du navigateur**. Le menu des langues permet de garder le même article et la même section.

Sélectionnez **Enregistrer cette langue hors ligne** pour consulter les articles et les images et effectuer des recherches hors ligne. Attendez que la mention **Disponible hors ligne** apparaisse avant de vous déconnecter. Si la commande **Mettre à jour la copie hors ligne** échoue, la copie précédente reste accessible. Téléchargez les supports d’exercice séparément dans la bibliothèque.

<a id="readme-practice"></a>

## Entraînement et test

Dans Aujourd’hui, choisissez séparément les sujets, les supports et les types de questions pour la lecture et l’écoute, ou gardez **Automatique**. Pour ajuster chaque niveau de départ, ouvrez Paramètres → [Modifier les points de départ et les centres d’intérêt](https://lingfern.com/start). Les choix sont enregistrés par profil. Selon le support : QCM, textes à trous, sélection de preuves, associations, tableaux, remise en ordre et réponses ouvertes.

Vous pouvez choisir plusieurs sujets et types de questions. Si vous ne sélectionnez qu’un support, ajoutez-en un tiré d’une autre œuvre ou laissez Lingfern choisir les supports.

Pour une leçon importée, sélectionnez tous ses supports, jusqu’à 32. Si la leçon comporte des réponses courtes, laissez **Type de question** sur **Automatique**. Sinon, vous pouvez aussi sélectionner tous les types de la leçon d’origine. Si vous dépassez la limite ou ne pouvez pas enregistrer la sélection, recherchez le titre avec **Rechercher des activités** dans Aujourd’hui. La liste des activités permet de commencer ou de reprendre l’entraînement sans proposer l’option **Test**.

L’aperçu peut expliquer le choix automatique. **Revoir** signale des erreurs consécutives sur la même compétence. **S’entraîner à nouveau** peut apparaître après une erreur, le recours à un indice ou au dictionnaire, ou plusieurs demandes de lecture du même enregistrement. Reprendre la lecture après une pause ou réessayer après un échec compte comme une nouvelle demande. **Révision** indique que le moment de réviser est venu.

- **Entraînement** · Exemples, trois indices (objectif, piste, langue), dictionnaire et autoévaluation lorsqu’ils sont disponibles.
- **Test** · Le même exercice, sans assistance ni IA ; retour après la fin. Réécoute et déplacement dans l’audio restent possibles.

Les questions objectives donnent lieu à une note et à une explication. Pour les réponses libres, consultez les commentaires intégrés ou évaluez votre travail. Après avoir envoyé un exercice, vous pouvez aussi demander une **Correction par IA** en ligne. Pour une question ouverte, **Passer cette question** conserve votre brouillon. Sélectionnez **Reprendre la réponse** pour le compléter avant l’envoi.

<a id="readme-workspace"></a>

## Lecture et commandes audio

- Sélectionnez un passage pour consulter le dictionnaire ou surligner ; enregistrez des notes sur le support.
- La grille de réponses localise une question sans activer la saisie. Sur mobile, le panneau de réponses se déplie et se redimensionne ; sur ordinateur, le texte défile avec la page et le panneau de réponses séparément.
- En écoute, les groupes et les questions de l’enregistrement en cours apparaissent dans l’ordre. Vous pouvez faire une pause, réécouter le son ou passer à un autre endroit. Si vous changez de question pour un même enregistrement, la lecture continue et vos brouillons sont conservés.
- Vos brouillons s’enregistrent au fil des réponses. Validez après la dernière question. Vous pouvez reprendre une séance inachevée ou confirmer **Recommencer** pour la remplacer. Si l’enregistrement échoue, utilisez l’option proposée pour réessayer, récupérer le brouillon ou l’exporter avant de quitter la page.
- Travaillez sur une même activité dans un seul onglet. Si une réponse différente a été enregistrée dans un autre onglet, copiez le texte non enregistré avant de choisir **Réessayer** pour charger les réponses enregistrées.

<a id="readme-history"></a>

## Historique et progression

Dans Aujourd’hui, ouvrez l’[Historique](https://lingfern.com/progress) pour revoir les séances et réponses ou reprendre une séance. Vous pouvez supprimer une séance ou un résultat synchronisé autonome après confirmation. Supprimer une séance combinée efface ses deux parties liées. Confirmez l’heure de fin si l’option de correction apparaît.

La suppression d’un exercice conserve la trace des documents lus ou écoutés. Après synchronisation, les autres appareils en tiennent compte pour limiter les répétitions. **Recommencer** efface cette trace pour l’exercice concerné uniquement.

Dans l’historique, cliquez sur la flèche à côté du titre pour voir les réponses enregistrées. Le titre d’une entrée complète ouvre les questions initiales, les commentaires et le score. Le titre d’un résumé synchronisé peut relancer l’exercice immédiatement.

Pour recommencer, dépliez l’entrée et choisissez **Entraînement** si cette option est proposée. Vous reprenez le brouillon disponible pour la même série de questions hors entraînement combiné, ou vous démarrez une nouvelle tentative. Le résultat initial est conservé. Les règles du test restent en vigueur si vous reprenez le test soumis avec toutes ses questions.

Dépliez aussi les résumés associés au même exercice. Avant de passer hors ligne, suivez les indications pour télécharger les ressources manquantes. Si seuls les résumés synchronisés sont disponibles, les choix de réponse ou les étapes à remettre dans l’ordre peuvent varier. Sans l’énoncé initial, le mot à compléter peut aussi changer.

Dans **Paramètres → [Compagnon du jour](https://lingfern.com/settings/growth)**, personnalisez l’un des 40 modèles ou importez votre création. Les réponses envoyées aux exercices et les recherches enregistrées font grandir votre compagnon. Toucher le compagnon déclenche une animation sans le faire grandir. [Guide et exemples en chinois](growth.md)

Chaque citation du jour renvoie à sa source. Vous pouvez déplier les textes longs et actualiser la page pour afficher une autre citation.

<a id="readme-library"></a>

## Bibliothèque

Dans la [Bibliothèque](https://lingfern.com/library), la section **Référence** donne accès aux outils suivants.

- **[Dictionnaire](https://lingfern.com/library/dictionary)** · Saisissez un mot et appuyez sur Entrée ou choisissez une suggestion pour voir les définitions en anglais. En lecture, vous pouvez consulter le sens des mots sélectionnés. Enregistrez les définitions sur la page du dictionnaire.
- **[Dictionnaire d’usage anglais](https://lingfern.com/library/grammar)** · Recherche par mot-clé, parcours alphabétique et explications dépliables.
- **[Tableau phonétique IPA](https://lingfern.com/library/ipa)** · Choisissez une des 13 langues en vue simple. En vue détaillée, repérez les sons d’une langue ou comparez deux langues. Décochez tout pour écouter les sons sur le tableau de référence sans ouvrir le panneau des détails.
- **[Arbre de structure](https://lingfern.com/library/trees)** · Analysez la syntaxe anglaise sous sept formes et la formation des mots dans 26 langues, directement sur votre appareil.

Le dictionnaire d’usage affiche les explications dans la langue de l’interface ou en anglais si nécessaire. Les exemples, les constructions et les contrastes sont en anglais.

Choisissez Cambridge, Oxford Learner’s Dictionaries, Wiktionary ou Merriam-Webster pour les recherches externes. Les liens ouvrent le site du fournisseur ; les liens d’usage utilisent Cambridge Grammar.

Ouvrez les [Favoris](https://lingfern.com/library/saved) depuis le dictionnaire. Utilisez ★/☆ à côté d’une définition pour l’ajouter ou la retirer. En haut de la bibliothèque, l’[Historique](https://lingfern.com/library/history) permet de rouvrir les recherches de dictionnaire, d’usage et d’IPA ainsi que les arbres de structure enregistrés par nom. Si plusieurs appareils ont enregistré des arbres différents sous le même nom, dépliez l’entrée pour télécharger les autres copies au format JSON.

<a id="readme-syntax-tree"></a>

### Arbre de structure

**Arbre syntaxique** · Saisissez une phrase, un arbre entre crochets ou entre parenthèses, un plan indenté ou une notation de dépendances. Appuyez sur **Entrée** pour dessiner ou sur **Maj+Entrée** pour insérer une ligne. Vous pouvez aussi coller une dérivation CCGbank AUTO pour en conserver les catégories et les branches. Les arbres entre crochets ou entre parenthèses et les plans indentés sont analysés localement.

La langue est détectée sur votre appareil. Si aucun analyseur local ne convient à la langue et au type d’arbre, appuyez sur **Entrée** pour envoyer le texte à l’assistant configuré. La saisie et le changement de vue ne déclenchent aucun envoi. L’option **Vérifier après génération**, désactivée par défaut, soumet l’arbre généré à l’IA pour vérification.

Si l’option **Déplacement** est disponible, activez-la et faites glisser le constituant sur son nouveau nœud parent. Chaque déplacement du même constituant laisse une nouvelle trace portant le même indice. Dans un arbre de dépendances, la tête change et les mots gardent leur ordre. Échap quitte ce mode. Un clic droit ou un appui long ouvre le menu du nœud. Lorsque les deux nœuds sont visibles, activez **Style → Flèches de déplacement** pour suivre le déplacement de la trace ou de la copie jusqu’à la position suivante. La flèche peut passer sous la dernière rangée si nécessaire.

**Arbre morphologique** · Saisissez un mot dans l’une des 26 langues prises en charge, comme `inutilement` ou `学生们`, une segmentation ou des étapes comme `happy → happiness`. Appuyez sur **Entrée**, choisissez une interprétation et modifiez le libellé du nœud. La bulle de dialogue ouvre l’assistant avec les compétences du mode actif. L’analyse locale ne nécessite pas de clé API.

En cas de doute sur un mot court ou commun à plusieurs langues, réglez **Théorie → Langue analysée**. Le mot peut rester entier si les règles et le dictionnaire ne permettent pas de justifier une découpe.

Dans **Théorie**, choisissez un préréglage, ajustez les hypothèses et comparez les deux arbres. Les nœuds masqués restent dans l’analyse. Les préréglages théoriques enregistrés sont aussi synchronisés via GitHub.

Les brouillons sans nom restent sur cet appareil. **Enregistrer** ajoute une version nommée à l’historique. Exportez en JSON pour poursuivre les modifications, ou en SVG, PNG, WebP, JPEG ou PDF pour la présentation. [Guide des arbres de structure en chinois](structure-tree.md)

Dans **Exporter**, cliquez sur l’extension à côté du nom de fichier et choisissez **LaTeX**.

- **Insérer l’arbre dans un article** — Choisissez **Copier le préambule** et collez le contenu avant `\begin{document}`. Choisissez ensuite **Copier le code de l’arbre** et collez le code à l’endroit voulu dans le texte.
- **Compiler l’arbre seul** — Choisissez **Copier le document entier** et collez le contenu dans un fichier `.tex` vide. Le bouton **Télécharger** fournit le même code source. Compilez le fichier avec XeLaTeX.

Si le nom de fichier proposé est trop long, Lingfern le raccourcit et ajoute un identifiant court. Vous pouvez le modifier avant l’enregistrement sans changer l’arbre.

<a id="readme-offline"></a>

## Téléchargements hors ligne et import de ZIP

Dans **Contenu hors ligne**, effectuez une recherche ou parcourez **Lecture**, **Écoute** et **Références**. Sélectionnez les ressources, puis choisissez **Télécharger**. Pour libérer de l’espace, sélectionnez les ressources installées et choisissez **Retirer**. Les ressources installées sont accessibles hors ligne sur cet appareil.

Pour un exercice d’écoute généré automatiquement, les enregistrements nécessaires sont téléchargés en premier. Dès que le statut **Enregistré en partie** apparaît, vous pouvez commencer. Attendez le statut **Installé** pour utiliser le pack complet hors ligne. En cas d’interruption, sélectionnez le pack puis **Télécharger** ou **Retirer**.

Les modèles pour l’anglais se trouvent dans **Contenu hors ligne → Références → Arbre syntaxique**. La sélection automatique parcourt les modèles installés et compatibles pour les constituants, en commençant par **AJ-BERT · Haute précision** (sur téléphone, tablette et ordinateur compatibles), Stanza, puis Charniak. Si le mode automatique sélectionne AJ-BERT et que l’analyse échoue, il ignore Stanza pour cette phrase et essaie Charniak s’il est disponible. Pour les dépendances, le mode automatique privilégie Stanza, puis UDPipe. AJ-BERT et les deux modules Stanza nécessitent UDPipe. Les dérivations CCG utilisent Hol-CCG. Les règles intégrées restent disponibles hors ligne en cas d’échec. Vérifiez le résultat.

Le choix manuel dans **Analyseur** reste enregistré par type d’arbre pour ce profil et cet appareil jusqu’au retour au mode automatique. L’option **Règles intégrées** permet de se passer des modèles. L’installation ou le changement de modèle conserve l’arbre. Utilisez **Relancer l’analyse** si vous ne l’avez pas modifié depuis sa génération. **Arbre actuel** indique l’analyseur utilisé.

Pour installer un ZIP compatible, utilisez **Importer des ressources → Importer un ZIP**. Gardez le fichier pour le réinstaller ou l’utiliser sur un autre appareil. AJ-BERT, les deux modules Stanza et Hol-CCG sont disponibles uniquement en téléchargement direct. Si un import par lot est interrompu, relancez-le uniquement pour les fichiers ZIP restants.

Si le navigateur le permet, utilisez son option d’installation ou d’ajout à l’écran d’accueil pour utiliser Lingfern comme application web.

<a id="readme-backup"></a>

## Profils et sauvegardes

Changez de profil dans **Paramètres → Sauvegarde**. À l’export du ZIP, gardez le nom proposé `lingfern-YYYY-MM-DD` ou choisissez-en un autre. Le nom enregistré dans le ZIP sera celui du profil restauré. Renommer le fichier téléchargé ne modifie pas ce nom. En cas de noms identiques, vérifiez la date et l’heure de création ou le numéro avant de changer de profil ou d’en supprimer un.

Le ZIP standard conserve votre brouillon actuel et, si l’espace le permet, les indices consultés par question et le choix d’utiliser la langue du navigateur. Gardez l’original. La recompression peut supprimer les liens avec les brouillons synchronisés et le récapitulatif des questions passées. Pour retrouver hors ligne les autres réponses visibles et les indices consultés dans les exercices en cours, cochez **Garder les autres réponses et les indices par question (import impossible sur les anciennes versions)** à l’export. Le ZIP enrichi conserve ces données après recompression.

Vérifiez le nom et le nombre d’enregistrements avant l’import. Une fois l’import confirmé, le nouveau profil devient actif. La suppression d’un profil local demande confirmation. Les autres profils et les copies du dépôt distant sont conservés. Si vous supprimez le dernier profil, un nouveau profil local est créé. Si un document enregistré change pendant la confirmation, même dans la corbeille, relisez l’avertissement et confirmez à nouveau la suppression.

Le ZIP du profil est **non chiffré**. Il contient les sessions, réponses et brouillons, favoris, recherches, retours, préférences, créations et images du compagnon du jour et documents de rédaction, y compris la corbeille et les versions enregistrées. Gardez-le en lieu sûr. Réinstallez les ressources et les fichiers audio séparément. Les clés API disposent de leur propre export chiffré.

La sauvegarde JSON de rédaction restaure des copies des documents et des extensions transférables. Les deux sauvegardes excluent les conversations et les brouillons d’arbres sans nom. Conservez la phrase secrète à part du fichier de clés chiffré.

Avant de changer d’appareil, exportez séparément les arbres importants en JSON. Exportez aussi les gros documents en DOCX. Les conversations enregistrées peuvent être synchronisées. Utilisez une sauvegarde pour transférer tout l’historique des versions.

<a id="readme-sync"></a>

## Synchronisation GitHub automatique

1. Dans les paramètres, choisissez **Connecter GitHub**. Si un choix de profil vous est proposé, sélectionnez **Copier le profil actuel pour ce compte** pour synchroniser une copie de vos données actuelles ou restaurées. **Passer au profil du compte** ouvre le profil du compte sans y fusionner les données locales.
2. Si le dépôt est déjà associé, vérifiez son nom et l’état de la synchronisation. Pour une première association, créez un dépôt **privé** dédié avec un fichier README. Autorisez la GitHub App à accéder uniquement à ce dépôt. Dans les paramètres, cliquez sur **Rechercher les dépôts autorisés**, sélectionnez le dépôt, puis cliquez sur **Vérifier le dépôt**. Vérifiez les informations avant de cliquer sur **Confirmer l’association**. La synchronisation automatique peut démarrer dès le choix du profil ou la confirmation de l’association.
3. La synchronisation transfère les résumés d’apprentissage, favoris, historique des recherches, préférences, créations et images du compagnon du jour et suppressions prises en charge. Une fois activée, elle envoie aussi les [versions des documents](writing.md#github-sync) respectant la limite de taille, images intégrées et fichiers Word compris. Les modifications hors ligne sont envoyées à la reconnexion.

Pour les exercices en cours ou terminés qui peuvent être synchronisés, le texte intégral des supports, les questions et les corrigés éventuels peuvent être envoyés avec vos brouillons et vos réponses soumises. Cela inclut les anciens enregistrements encore présents sur l’appareil. La limite de synchronisation de 4 096 000 unités de code UTF-16 s’applique séparément à la leçon et au relevé des réponses au format JSON. Si l’un des deux la dépasse, transférez l’exercice complet avec le ZIP du profil.

Les conversations IA enregistrées dans l’espace de rédaction, pour les arbres nommés et pour les créations de compagnons se synchronisent avec l’historique d’apprentissage. Un document lié peut accompagner sa conversation. Synchronisez les exercices en cours et les brouillons sur le premier appareil, puis reprenez-les depuis Aujourd’hui ou l’historique sur l’autre appareil. Git peut conserver des copies supprimées.

Les réponses à des trous différents d’une même question peuvent être fusionnées séparément. Si deux appareils ont modifié le même champ et que les deux modifications sont vérifiables, ouvrez **Autres réponses synchronisées** pour choisir la réponse à garder.

Si Lingfern ne peut pas fusionner un brouillon restauré sans risque, il le conserve sur cet appareil et laisse la copie synchronisée intacte. Comparez les deux avant de rendre vos réponses.

Une conversation reste sur cet appareil si elle nécessite plus de 6 000 fragments de messages ou si le document associé ou l’instantané de l’arbre est trop volumineux pour la première synchronisation. Les révisions de plus de 220 000 octets en UTF-8 restent aussi sur l’appareil. Exportez les documents volumineux séparément. Si une modification enregistrée ne rejoint pas la file de synchronisation, choisissez **Réessayer** dans Rédaction.

Une fois un test lié à un appareil terminé, la synchronisation peut transmettre le bilan, les énoncés et les réponses remises. Le test complet et les fichiers audio installés restent sur l’appareil d’origine. Pour transférer le relevé complet, utilisez le ZIP du profil.

La carte indique l’état actuel et la date de la dernière synchronisation réussie. Dans les paramètres, vous pouvez choisir **Synchroniser / Réessayer**, suspendre la synchronisation automatique ou dissocier le dépôt. Si la section **Conflits de synchronisation** apparaît, choisissez **Exporter le diagnostic des conflits** pour télécharger un résumé. Il ne contient ni les réponses ni les commentaires d’origine.

**Dissocier l’identité GitHub** ferme les sessions sur tous les appareils, désactive les liaisons de synchronisation, supprime les partages actifs et révoque les autorisations OAuth des clients MCP de ce compte. Déconnectez séparément les agents associés dans le navigateur. Les données locales et les fichiers du dépôt sont conservés. Suivez les instructions si la révocation côté GitHub n’est pas confirmée. Vous pouvez aussi révoquer un partage ou une connexion MCP sans déconnecter l’identité.

<a id="readme-ai"></a>

## Rédaction, IA et MCP

Dans [Rédaction](https://lingfern.com/writing), modifiez et exportez vos documents locaux. Dans l’assistant, utilisez `+` pour parcourir les compétences et les packs, `/` pour choisir une compétence et `@` pour sélectionner un pack.

Ouvrez les fichiers DOCX et Markdown dans le même éditeur paginé. L’historique permet de restaurer une version antérieure. Dans la liste des documents et la corbeille, vous pouvez coller un texte ou une formule sur plusieurs lignes dans la barre de recherche.

Quand vous importez un PDF ou le joignez à une demande dans l’assistant, Lingfern lit la couche de texte page par page. La taille du fichier, le nombre de pages et la quantité totale de texte extrait n’ont pas de limite fixe. Pour les pages numérisées, effectuez d’abord une reconnaissance de texte (OCR). Les PDF volumineux nécessitent assez de mémoire et d’espace de stockage local. Si le texte dépasse la taille maximale d’une requête ou la fenêtre de contexte du modèle, ouvrez le PDF dans l’éditeur et sélectionnez le passage à envoyer.

Décrivez la modification avec vos propres mots. Une demande claire peut être appliquée directement et la modification peut être annulée. Pour comparer plusieurs possibilités, demandez des variantes puis choisissez-en une dans la conversation.

Vérifiez les modifications avant de les accepter et conservez le fichier original pour les [mises en page Word complexes](writing-docx.md).

<a id="readme-keys"></a>

### Clés API et modèles

Dans **[Paramètres → Assistant IA](https://lingfern.com/settings/assistant)**, ajoutez une clé API ou choisissez **Serveur MCP → Agent externe**.

La carte **Assistant IA** indique le modèle du volet, la connexion de l’agent et les éventuels choix distincts pour les corrections. Ouvrez-la pour consulter les modèles attribués et gérer les clés API et les outils externes. Copiez les instructions sur le site que vous comptez utiliser. L’adresse MCP indiquée est celle de la carte. L’aperçu local ne fonctionne que si le client peut y accéder.

Pour OpenAI et les services compatibles, choisissez Chat Completions ou Responses sous **API**. Anthropic et Gemini utilisent chacun leur propre protocole.

Pour un [fournisseur personnalisé](writing.md#choose-a-model-source), saisissez l’URL de base HTTPS publique avec le chemin requis. Omettez les paramètres de requête et les suffixes `/models`, `/chat/completions` et `/responses`. Choisissez Bearer, `api-key` ou `x-api-key` selon les indications du fournisseur. Vérifiez l’adresse avant de réutiliser une clé.

La liste des modèles confirme uniquement l’accès au catalogue. Utilisez **Tester la génération** pour vérifier une réponse courte, les arguments d’un appel d’outil ou la notation d’un exemple. Ces tests utilisent des données fictives et peuvent consommer votre quota. Ils n’exécutent aucun outil externe et n’enregistrent aucune note.

Pour suspendre une clé en conservant les modèles attribués, ouvrez **Modifier la clé**, décochez **Activer** et enregistrez. Cochez à nouveau la case pour réactiver la clé.

Dans **Sauvegarde chiffrée des clés**, saisissez une phrase secrète, choisissez **Sauvegarder sur GitHub** et confirmez le dépôt privé associé au profil. La synchronisation automatique exclut les clés. Pour les restaurer, téléchargez `lingfern-api-keys.json` à la racine du dépôt. Saisissez la phrase secrète d’origine, cliquez sur **Importer les clés chiffrées** et sélectionnez le fichier. L’importation remplace les clés de même identifiant et s’annule sans modification si de nouveaux identifiants portent le total à plus de 100 clés par profil.

<a id="readme-agents"></a>

### Agents externes et correction

Sur le site, sélectionnez **Copier les instructions** et envoyez les instructions copiées en privé à l’agent dans les cinq minutes. Aucune installation locale ni clé API n’est requise. L’agent doit pouvoir envoyer des requêtes HTTP depuis le serveur et continuer à accepter des tâches. Après l’association, Lingfern sélectionne automatiquement cet agent et un modèle disponible. Avant l’envoi, comparez le code de connexion dans l’onglet d’origine. Si l’invitation expire, copiez de nouveau les instructions. La lecture des exercices partagés nécessite une autorisation OAuth distincte.

Si vous lancez l’association dans la barre latérale de l’assistant, vous retrouvez votre brouillon dès que le client a enregistré ses modèles. Vous décidez quand l’envoyer. Si le destinataire est incertain, choisissez l’agent à l’aide du code de connexion.

Le [modèle d’instructions](lingfern-agent.en.md) ne contient aucune invitation. Si les instructions copiées ne contiennent pas de ticket, utilisez un client qui prend en charge MCP en mode natif avec OAuth. Avec OAuth, l’agent ne reçoit aucun code d’association. Vérifiez le client autorisé et le modèle dans Lingfern avant d’envoyer une requête.

Une seule connexion suffit pour la barre latérale et la correction en lecture et en écoute. Lingfern conserve le modèle choisi s’il est disponible. Sinon, il utilise le modèle par défaut de l’agent ou, à défaut, le premier de la liste. Pour remplacer les choix individuels, sélectionnez **Utiliser pour la barre latérale et la correction en lecture et en écoute**. Après l’envoi, **Correction par IA** note les réponses ouvertes. **Demander à l’IA** envoie uniquement les éléments sélectionnés dans l’aperçu. Vous pouvez conserver les commentaires dans une note sans modifier le score.

Les assistants de l’arbre et du compagnon du jour utilisent le modèle de rédaction. Vous pouvez choisir des modèles distincts pour la lecture et l’écoute. Les modèles accessibles par API et les agents externes partagent le même sélecteur de modèle. Le curseur **Effort de raisonnement** et le bouton en forme d’éclair du **Mode rapide** apparaissent selon les capacités du modèle. Le mode rapide peut entraîner des frais supplémentaires. [Guide de l’écriture et de l’IA en anglais](writing.md)

<a id="readme-tools"></a>

### Outils MCP et partage

- Ajoutez l’adresse HTTPS autorisée d’un [outil MCP](writing.md#imported-extensions) dans **Serveur MCP → Outils externes**. Lancez l’outil manuellement ou choisissez **Proposer pour la prochaine demande**. Vérifiez séparément chaque appel et son résultat. Le modèle peut demander d’autres appels à partir des résultats que vous avez approuvés.
- Pour une réponse enregistrée compatible, choisissez objectif, support/extrait, question, réponse et retour. Prévisualisez, copiez, exportez en Markdown/JSON ou utilisez le partage système disponible. Collez/importez le retour reçu, vérifiez-le et enregistrez-le séparément ; réponses et scores d’origine restent intacts.
- Connectez un client **Streamable HTTP + OAuth** à `https://lingfern.com/mcp`, puis partagez explicitement un instantané avec cette connexion. Le partage expire après **24 heures**, ou plus tôt si la connexion expire. Dans les paramètres, vous pouvez gérer et révoquer les partages et les accès des clients. Les clients autorisés peuvent rechercher et lire les instantanés partagés avec eux. Une permission distincte leur permet de rechercher les résumés de supports publics. L’autorisation de lire les contenus partagés permet aussi au client de recevoir les tâches que vous lui envoyez et d’y répondre. [Configuration et outils (anglais)](mcp-clients.md).

<a id="readme-preferences"></a>

## Langue et apparence

Quatorze langues d’interface ; thème clair/sombre/système ; navigation texte, icônes ou mixte distincte sur ordinateur et mobile ; dictionnaire externe par défaut ; points de départ et intérêts modifiables ; clavier, tactile et préférence de réduction des animations.

Changez de couleurs dans **Paramètres** → **Palette**. **33 palettes** sont proposées : **Par défaut** et 32 alternatives, dont **Fougère**, toutes en clair et sombre. Le mode système/clair/sombre est enregistré séparément. Les couleurs suivent vos préférences sur le site, l’introduction et les pages installées hors ligne, y compris le logo et la fougère de Boston proposée par défaut dans Aujourd’hui.

Les supports anglais restent en anglais. Les consignes A1–A2 révisées ont une aide traduite ; les consignes B1–C2 et About restent en anglais.

**Rechercher des mises à jour → Mettre à jour** recharge la page en conservant la progression sauvegardée.

La page [À propos](https://lingfern.com/settings/about) explique le fonctionnement hors ligne de Lingfern et précise quelles données sont transmises lors de la synchronisation ou de l’utilisation de l’IA. Elle regroupe aussi les liens du projet, les crédits et les licences. Les sources de chaque support figurent dans sa fiche.

<a id="readme-privacy"></a>

## Données et confidentialité

Les données restent dans le stockage du site de ce navigateur. Sauvegardez avant de l’effacer ou de changer d’appareil. La synchronisation GitHub est facultative et ne remplace pas une sauvegarde complète.

Aucune publicité ni télémétrie activée par défaut. Lorsque vous utilisez l’IA, le fournisseur d’API ou l’agent externe choisi reçoit le contexte de votre demande. L’assistant de rédaction peut y joindre jusqu’à dix messages précédents de la même conversation. Une révocation ne peut effacer les copies déjà reçues ailleurs. Les résultats décrivent des performances aux tâches, pas un niveau CECR certifié ni une note d’examen.

<a id="readme-development"></a>

## Exécution locale et contributions

Utilisez la version Node.js de [`.nvmrc`](../.nvmrc), puis, à la racine du dépôt :

```sh
npm ci
npm run build
npm run preview
```

Ouvrez [l’aperçu local](http://127.0.0.1:8787/today). L’apprentissage local ne demande pas d’identifiants GitHub/Cloudflare.

- [Développement et vérifications (anglais)](development.md)
- [Format ZIP communautaire](../community-content.md)
- [Clients MCP (anglais)](mcp-clients.md)
- [Issues](https://github.com/euanylin/lingfern/issues)

Décrivez les étapes de reproduction sans joindre données privées ni identifiants.

<a id="readme-license"></a>

## Licences et crédits

Le code développé par Lingfern est sous licence [Apache-2.0](../LICENSE). La documentation et les autres contenus originaux de Lingfern hors code relèvent de [CC BY 4.0](../LICENSES/CC-BY-4.0.txt). Conservez les mentions requises et le lien du projet. Les ressources de tiers gardent leurs propres conditions et le logo relève d’une [politique de marque](../BRAND.md) distincte.

- [Licences](../LICENSING.md)
- [Crédits des contenus et dépendances d’exécution](../public/THIRD_PARTY_NOTICES.md)
- [Avis relatifs aux dépendances de développement](../Dependency_Notices.md)

[Retour en haut](#readme-top)
