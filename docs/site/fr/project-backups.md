---
title: "Sauvegarde et restauration du code source"
description: "Créez et vérifiez un instantané du projet, restaurez-le dans un nouveau dossier et contrôlez la chaîne de sauvegardes et la capacité restante."
---

`npm run backup` sauvegarde le projet local. Vérifiez les places disponibles avec `npm run backup -- --status` et conservez toute la chaîne des sauvegardes parentes. Les [profils du navigateur](../../../README.md#readme-backup), les secrets, les justificatifs privés et les données de production nécessitent des sauvegardes distinctes.

Faites une sauvegarde avant toute modification et une autre avant la livraison. Notez chaque nom d’instantané renvoyé par la commande. Pour déplacer les données d’apprentissage, utilisez [l’archive ZIP du profil](../../../README.md#readme-backup), les [exports de Rédaction](../../../docs/writing.md#storage-and-exchange) et les ressources ou le fichier de clés chiffré enregistrés séparément.

## Restauration {#restore}

Dans le terminal, affectez à `SNAPSHOT` uniquement le nom du dossier horodaté en UTC qui termine le chemin affiché par la commande de sauvegarde. Affectez à `DESTINATION` le chemin d’un nouveau dossier dans un dossier existant.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Choisissez un dossier de destination qui n’existe pas encore. Avant de le créer, la restauration vérifie les fichiers sources à l’aide des empreintes du manifeste. Elle vérifie aussi les copies. Comparez les fichiers restaurés à des empreintes conservées séparément avant de retirer les originaux. Réinstallez les dépendances, configurez les identifiants à part et recompilez le site.

## Conservation des sauvegardes {#retention}

`npm run backup` conserve jusqu’à 30 instantanés complets. Les fichiers inchangés ne sont réutilisés qu’après vérification. Si une copie héritée manque ou est endommagée, le nouvel instantané reprend le fichier du dossier de travail sans toucher à l’ancienne copie. À la limite de capacité, la rotation vérifie d’abord les fichiers nécessaires au deuxième instantané le plus ancien. Une fois le nouveau sauvegardé, ce deuxième instantané devient une base complète sous son nom initial. Seul le plus ancien est supprimé. Prévoyez la place pour une copie complète. Ne supprimez jamais un dossier parent à la main.

La sauvegarde, la restauration et la consolidation partagent le même verrou. Vérifiez le propriétaire d’un verrou obsolète avant de le retirer. Relancez la sauvegarde après une interruption de la rotation. Examinez séparément les chaînes déconnectées. La rotation automatique ignore les instantanés incomplets et les dossiers portant d’autres noms.

## Regroupement des sauvegardes {#consolidation}

Obtenez une autorisation explicite avant d’exécuter `node scripts/backup.mjs --compact`. Si une autre chaîne dépend de l’un de ces instantanés, la commande s’arrête sans rien modifier. La commande vérifie le dernier instantané complet, enregistre une copie autonome et supprime définitivement tous les instantanés de la chaîne d’origine. Les chaînes indépendantes et les dossiers incomplets sont conservés. Toute suppression supplémentaire nécessite une autre autorisation. Exécutez ensuite `npm run backup` pour enregistrer les modifications en attente.

[Test de récupération](../../../tests/backup.test.mjs)
