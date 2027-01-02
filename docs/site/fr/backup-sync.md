---
title: "Sauvegarde du profil et synchronisation avec GitHub"
description: "Exportez le profil en ZIP et vérifiez les données synchronisées. Préparez séparément les arbres sans nom, les versions des documents et les ressources hors ligne."
---

1. Sur l’ancien appareil, ouvrez [Paramètres](https://lingfern.com/settings) → **Sauvegarde**, vérifiez le profil et choisissez **Télécharger la sauvegarde**. Pour retrouver les autres réponses hors ligne, cochez **Garder les autres réponses et les indices par question (import impossible sur les anciennes versions)**. Donnez au ZIP un nom reconnaissable. Il est en clair, gardez-le à l’abri.
2. Exportez en JSON les arbres sans nom et ceux que vous souhaitez conserver, et en DOCX les grands documents Word. Pour les clés, utilisez **Sauvegarde chiffrée des clés**. Réinstallez les packs et l’audio sur le nouvel appareil.
3. Importez le ZIP depuis les sauvegardes du nouvel appareil. Vérifiez le nom du profil et le nombre d’éléments. L’aperçu ne compte qu’une fois chaque réponse disponible, chaque ressource consultée et chaque favori, même si le ZIP contient à la fois une copie locale et une copie synchronisée. Restaurez les données dans un profil distinct et contrôlez l’historique, les favoris, les textes et leurs révisions.
4. Dans les paramètres, choisissez **Connecter GitHub**. Si un choix de profil vous est proposé, sélectionnez **Copier le profil actuel pour ce compte** pour synchroniser une copie de vos données actuelles ou restaurées. **Passer au profil du compte** ouvre le profil du compte sans y fusionner les données locales.
5. Si le dépôt est déjà associé, vérifiez son nom et l’état de la synchronisation. Pour une première association, créez un dépôt **privé** dédié avec un fichier README. Autorisez la GitHub App à accéder uniquement à ce dépôt. Dans les paramètres, cliquez sur **Rechercher les dépôts autorisés**, sélectionnez le dépôt, puis cliquez sur **Vérifier le dépôt**. Vérifiez les informations avant de cliquer sur **Confirmer l’association**. La synchronisation automatique peut démarrer dès le choix du profil ou la confirmation de l’association.
6. Si le dépôt appartient à un autre profil, passez à ce profil ou choisissez un autre dépôt. En ligne, si la synchronisation automatique est activée, cliquez sur **Synchroniser** et vérifiez l’heure de la **Dernière synchronisation réussie**.

![Les commandes de téléchargement et de restauration d’une sauvegarde sous le profil actif](/docs-media/fr/backup-sync.webp)

## Vérifier le transfert des données {#check}

Sur les deux appareils, ouvrez une même réponse envoyée, un favori et un document. Le ZIP du profil exclut les conversations avec l’assistant et les arbres sans nom. La synchronisation automatique omet une partie de l’historique de rédaction.

Pour retrouver un état précis du texte, [consultez l’historique du document](doc:restore) sur l’ancien appareil.

Terminez la synchronisation sur le premier appareil avant de changer d’appareil. Les modifications apportées à différents trous, cellules de tableau, associations ou éléments d’une réponse écrite peuvent être fusionnées séparément. Pour une question de classement, la séquence complète est synchronisée.

Si deux appareils modifient le même champ, un numéro souligné dans la **Grille de réponses** indique qu’une autre réponse est disponible. Avant l’envoi, ouvrez **Autres réponses synchronisées** dans la question et choisissez **Utiliser cette réponse** pour remplacer uniquement ce champ.

- Par défaut, la case de l’étape 1 est décochée. Le ZIP standard conserve votre brouillon actuel et, si l’espace le permet, les indices consultés par question et le choix d’utiliser la langue du navigateur. Après la restauration, relancez la synchronisation pour retrouver les autres réponses. Si l’historique est incomplet ou l’application trop ancienne, certaines peuvent manquer.
- Si vous cochez la case, le ZIP conserve aussi les autres réponses visibles et les indices consultés pour chaque question des exercices en cours. Ces données restent disponibles après recompression. Après la restauration, vous pouvez choisir une autre réponse hors ligne sans relancer la synchronisation. Cette option ne change pas les données envoyées.

Recompresser un ZIP standard peut supprimer les références qui relient les brouillons aux versions synchronisées précédentes. Si vous cochez la case de l’étape 1, le ZIP enrichi conserve ces références après recompression. Gardez l’original si vous exportez ensuite un ZIP standard. Si Lingfern ne peut pas fusionner un brouillon restauré sans risque, il le conserve sur cet appareil et laisse la copie synchronisée intacte. Comparez les deux avant de rendre vos réponses.

Si vous envoyez le même exercice depuis deux appareils, Lingfern exclut des statistiques les questions dont les réponses divergent. Certains conflits peuvent passer inaperçus si une réponse d’origine manque.

Si une question marquée comme passée comporte aussi une réponse, Lingfern l’exclut des statistiques jusqu’à la résolution du conflit, à condition que le récapitulatif des questions passées soit valide. Dans un ZIP standard, ce récapitulatif facultatif figure dans le commentaire de l’entrée `syncEvents.json` et peut disparaître lors de la recompression. Le ZIP enrichi enregistre le récapitulatif disponible dans `recovery.json`, ce qui le préserve lors de la recompression.

Si la suppression de certaines données empêche de rendre un exercice, sélectionnez son titre dans l’[Historique](doc:resume) pour télécharger les réponses restantes.

Si vous supprimez un exercice ou un test sur un autre appareil ou si vous y choisissez **Recommencer**, la synchronisation efface aussi la tentative initiale ici. Seul l’onglet resté ouvert conserve temporairement les réponses que vous y avez modifiées sans les envoyer. Avant de le quitter, choisissez **Télécharger la réponse actuelle**. Le téléchargement ne rétablit pas la tentative et ne la synchronise pas à nouveau. Cette option est indisponible pour les tests liés à un appareil.

Une fois un test lié à un appareil terminé, la synchronisation peut transmettre le bilan, les énoncés et les réponses remises. Le test complet et les fichiers audio installés restent sur l’appareil d’origine.

> [!TIP]
> Le ZIP du profil contient les créations et les images du compagnon du jour. La synchronisation peut aussi les envoyer au dépôt privé. Le dépôt privé peut recevoir les textes complets des exercices, les questions, les corrigés, vos brouillons et vos réponses soumises, les documents compatibles et les conversations enregistrées. Le transfert des leçons importées de grande taille peut être incomplet. Gardez les anciennes données et la sauvegarde jusqu’à la fin des contrôles.
