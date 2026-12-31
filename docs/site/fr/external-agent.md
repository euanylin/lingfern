---
title: "Association et vérification d’un agent externe"
description: "Créez une invitation temporaire, comparez les codes dans l’onglet d’origine et testez l’envoi d’une tâche avec un exemple sans données personnelles."
---

1. Ouvrez [Assistant IA](https://lingfern.com/settings/assistant) → **Serveur MCP** → **Agent externe**. Utilisez **Copier les instructions** sur le site ou l’aperçu local voulu.
2. Dans les cinq minutes, envoyez l’invitation complète en privé à une session de confiance. Le client doit pouvoir joindre l’adresse indiquée depuis son serveur et rester en attente de tâches.
3. Après l’association, Lingfern sélectionne automatiquement cet agent et un modèle disponible. Avant l’envoi, comparez le code de connexion dans l’onglet d’origine. Vous pouvez changer d’agent ou de modèle dans la barre latérale.
4. Sous **Modèles par fonctionnalité**, développez **Tester la génération**. Choisissez le modèle de l’agent associé et l’option **Réponse texte**. Cliquez sur **Tester la génération** pour envoyer un code de test sans vos documents, pièces jointes ni historique de discussion. Le test peut consommer du crédit. Vérifiez le résultat avant de partager vos contenus.

Si vous lancez l’association dans la barre latérale de l’assistant, vous retrouvez votre brouillon dès que le client a enregistré ses modèles. Vous décidez quand l’envoyer. Si le destinataire est incertain, choisissez l’agent à l’aide du code de connexion.

## Invitation expirée ou tâche non reçue {#check}

Si l’invitation a expiré, copiez-en une nouvelle. Une nouvelle invitation remplace uniquement l’invitation encore inutilisée du même profil dans le même onglet. Après autorisation, vérifiez que le client a enregistré au moins un modèle disponible.

Vérifiez que le client attend toujours les tâches et peut joindre l’adresse indiquée. Un client distant ne peut généralement pas atteindre un aperçu local sur votre ordinateur.

Si les instructions copiées ne contiennent pas de ticket, utilisez un client qui prend en charge MCP en mode natif avec OAuth. Le modèle de référence ne contient aucune invitation. Avec OAuth, l’agent ne reçoit aucun code d’association. Vérifiez le client autorisé et le modèle dans Lingfern avant d’envoyer une requête.

Pour donner accès à un exercice enregistré, vérifiez [les autorisations MCP et le partage d’instantanés](doc:mcp-clients).

> [!TIP]
> Gardez l’invitation confidentielle comme un identifiant temporaire. Le jumelage sert aux tâches envoyées. L’accès aux instantanés d’exercices enregistrés demande une autorisation et un partage explicites distincts.
