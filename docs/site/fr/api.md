---
title: "Clé API et choix du modèle de l’assistant IA"
description: "Ajoutez vos identifiants, choisissez le protocole et testez séparément l’accès à la liste des modèles et la génération de texte pour diagnostiquer une absence de réponse."
---

1. Dans [Paramètres](https://lingfern.com/settings) → [Assistant IA](https://lingfern.com/settings/assistant), choisissez **Ajouter une clé** sous **Clés API**. Vérifiez le fournisseur et l’adresse du service avant de saisir la clé dans le champ prévu.
2. Pour OpenAI et les services compatibles, choisissez Chat Completions ou Responses dans le menu **API** selon les indications du fournisseur. Cliquez sur **Ajouter une clé** pour enregistrer la clé. Pour actualiser la liste, choisissez **Récupérer les modèles disponibles**.
3. Cochez les modèles souhaités et cliquez sur **Ajouter les modèles sélectionnés**. Vous pouvez aussi utiliser **Saisir un ID de modèle**, entrer l’identifiant fourni et cliquer sur **Ajouter un modèle**.
4. Dans **Modèles par fonctionnalité**, choisissez le modèle du panneau latéral sous **Rédaction**. Pour la notation de la lecture et de l’écoute, gardez le modèle par défaut ou choisissez-en deux différents.
5. Développez **Tester la génération**, vérifiez le modèle et choisissez **Réponse texte**. Si vous acceptez d’utiliser du crédit, cliquez sur **Tester la génération** pour lancer le test.

## Modèle disponible mais sans réponse {#check}

La liste et la génération font appel à deux requêtes distinctes. Vérifiez l’activation de la clé, le protocole, l’identifiant et le crédit disponible. Ne copiez jamais la clé dans une conversation ou un signalement.

Pour utiliser le modèle d’un autre client, [associez un agent externe](doc:external-agent).

> [!TIP]
> Les clés sont exclues de la synchronisation courante et du ZIP du profil. Utilisez **Sauvegarde chiffrée des clés** pour les transférer et séparez le fichier chiffré de sa phrase secrète.
