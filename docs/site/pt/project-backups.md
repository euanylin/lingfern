---
title: "Backup e restauração do código-fonte do projeto"
description: "Crie e valide uma cópia do código, restaure-a em uma nova pasta e confira a cadeia de backups, os limites de retenção e o espaço disponível."
---

`npm run backup` retorna um ponto de recuperação. Verifique a capacidade com `npm run backup -- --status`. Mantenha a cadeia pai intocada. [Perfis de navegador](../../../README.md#readme-backup), segredos, evidências privadas e dados de produção precisam de planos de recuperação separados.

Execute o comando antes de editar e novamente antes da entrega. Registre o nome do snapshot que ele retorna. Uma árvore de trabalho inalterada pode retornar o mesmo nome duas vezes. Reconstrua o site a partir da fonte restaurada após reinstalar as dependências. Para mover os dados de um aprendiz, use [o arquivo ZIP do perfil](../../../README.md#readme-backup), [as exportações de escrita](../../../docs/writing.md#storage-and-exchange) e quaisquer recursos salvos separadamente ou o arquivo de chave criptografada.

## Restauração {#restore}

```sh
node scripts/backup.mjs --restore <UTC-snapshot-name> <new-destination>
```

Verifique os arquivos restaurados contra hashes independentes antes de retirar qualquer fonte. Reinstale as dependências e configure as credenciais separadamente.

## Retenção de backups {#retention}

`npm run backup` mantém os últimos 30 snapshots completos. Um projeto inalterado reutiliza o último snapshot. Quando atingido o limite, um backup alterado verifica os arquivos necessários para transformar o segundo snapshot em uma base completa. Após o novo snapshot ser salvo, publica a base de referência sob o seu nome original e desativa apenas o snapshot mais antigo. Deixe espaço para uma base de referência completa. Nunca apague manualmente um diretório pai.

Backup, restauração e consolidação compartilham um mesmo lock. Verifique a posse antes de remover um lock obsoleto. Reproduza o backup após uma rotação interrompida. Históricos desconectados exigem inspeção. Snapshots incompletos e pastas de backup com nomes separados estão fora do rotação automática.

## Consolidação de backups {#consolidation}

Obtenha aprovação explícita antes de `node scripts/backup.mjs --compact`. Isso retira permanentemente todos os pontos de recuperação anteriores. Uma exclusão separada exige aprovação separada. Capture as alterações pendentes com `npm run backup` posteriormente.

[testes de recuperação](../../../tests/backup.test.mjs)
