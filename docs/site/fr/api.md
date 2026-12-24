---
title: "Clé API et choix du modèle de l’assistant IA"
description: "Ajoutez vos identifiants, choisissez le protocole et testez séparément l’accès à la liste des modèles et la génération de texte pour diagnostiquer une absence de réponse."
---

1. Dans [Paramètres](https://lingfern.com/settings) → [Assistant IA](https://lingfern.com/settings/assistant), choisissez **Ajouter une clé** sous **Clés API**. Vérifiez le fournisseur et l’adresse du service avant de saisir la clé dans le champ prévu.
2. Pour OpenAI et les services compatibles, choisissez Chat Completions ou Responses dans le menu **API** selon les indications du fournisseur. Enregistrez et choisissez **Récupérer les modèles disponibles** ou saisissez l’identifiant exact fourni.
3. Dans **Modèles par fonctionnalité**, affectez un modèle au panneau latéral. Pour la notation de la lecture et de l’écoute, gardez le modèle par défaut ou choisissez-en deux différents.
4. Si vous acceptez d’utiliser du crédit, choisissez **Tester la génération** pour tester une réponse courte.

## Modèle disponible mais sans réponse {#check}

La liste et la génération font appel à deux requêtes distinctes. Vérifiez l’activation de la clé, le protocole, l’identifiant et le crédit disponible. Ne copiez jamais la clé dans une conversation ou un signalement.

Pour utiliser le modèle d’un autre client, [associez un agent externe](doc:external-agent).

> [!TIP]
> Les clés sont exclues de la synchronisation courante et du ZIP du profil. Utilisez **Sauvegarde chiffrée des clés** pour les transférer et séparez le fichier chiffré de sa phrase secrète.
