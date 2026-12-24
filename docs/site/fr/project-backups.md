---
title: "Sauvegarde et restauration du code source"
description: "Créez et vérifiez un instantané du projet, restaurez-le dans un nouveau dossier et contrôlez la chaîne de sauvegardes et la capacité restante."
---

`npm run backup` retourne un point de récupération. Vérifiez la capacité avec `npm run backup -- --status`. Garantissez l'intégrité de la chaîne parente. [Profil de navigateur](../../../README.md#readme-backup), secrets, preuves privées et données de production nécessitent des plans de récupération séparés.

Exécutez la commande avant de modifier et à nouveau avant la livraison. Enregistrez le nom du snapshot retourné. Un arbre de travail inchangeable peut retourner le même nom deux fois. Réélaborez le site à partir de la source restaurée après avoir réinstallé les dépendances. Pour déplacer les données d'un apprenant, utilisez [le profil ZIP](../../../README.md#readme-backup), [les exports de texte](../../../docs/writing.md#storage-and-exchange) et tout autre ressource sauvegardée séparément ou le fichier clé chiffré.

## Restauration {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Vérifiez les fichiers restaurés contre des hachages indépendants avant de retirer toute source. Réinstallez les dépendances et configurez les crédentials séparément.

## Conservation des sauvegardes {#retention}

`npm run backup` conserve les derniers snapshots complets de 30. Un projet inchangeé réutilise le dernier snapshot. À saturation, un backup modifié vérifie les fichiers nécessaires pour passer du deuxième snapshot à une base complète. Après que le nouveau snapshot a été enregistré, il publie ce baseline sous son nom d'origine et retire uniquement le snapshot le plus ancien. Laisser de la place pour un baseline complet. Ne supprime jamais un répertoire parent manuellement.

Backup, restauration et consolidation partagent un même verrou. Vérifiez l'ownership avant de supprimer un verrou obsolète. Redémarrez la sauvegarde après une rotation interrompue. Les historiques déconnectés nécessitent un contrôle manuel. Les snapshots incomplets et les dossiers de sauvegarde portant un nom différent ne sont pas inclus dans la rotation automatique.

## Regroupement des sauvegardes {#consolidation}

Obtenir une approbation explicite avant `node scripts/backup.mjs --compact`. Cela retire définitivement tous les points de récupération plus anciens. Un nettoyage séparé nécessite une approbation séparée. Enregistrer les modifications en attente avec `npm run backup` ensuite.

[Test de récupération](../../../tests/backup.test.mjs)
