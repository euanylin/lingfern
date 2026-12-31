---
title: "Backup e restauração do código-fonte do projeto"
description: "Crie e valide uma cópia do código, restaure-a em uma nova pasta e confira a cadeia de backups, os limites de retenção e o espaço disponível."
---

`npm run backup` salva o projeto local. Consulte as vagas disponíveis com `npm run backup -- --status` e mantenha toda a cadeia de cópias anteriores. Os [perfis do navegador](../../../README.md#readme-backup), os segredos, as evidências privadas e os dados de produção precisam de backups separados.

Faça um backup antes de editar e outro antes de entregar. Anote o nome de cada instantâneo retornado pelo comando. Para transferir dados de aprendizagem, use o [ZIP do perfil](../../../README.md#readme-backup), as [exportações de Escrita](../../../docs/writing.md#storage-and-exchange) e os recursos ou o arquivo de chaves criptografado salvos separadamente.

## Restauração {#restore}

No terminal, atribua a `SNAPSHOT` apenas o nome da pasta com data e hora em UTC que aparece no fim do caminho exibido pelo comando de backup. Atribua a `DESTINATION` o caminho de uma pasta nova dentro de uma pasta existente.

```sh
node scripts/backup.mjs --restore "$SNAPSHOT" "$DESTINATION"
```

Escolha uma pasta de destino que ainda não exista. Antes de criá-la, a restauração compara os arquivos de origem com os hashes do manifesto. Também verifica as cópias. Antes de descartar os originais, compare os arquivos restaurados com hashes guardados de forma independente. Reinstale as dependências, configure as credenciais separadamente e gere o site de novo.

## Retenção de backups {#retention}

`npm run backup` mantém até 30 instantâneos completos. Os arquivos inalterados só são reutilizados após a verificação. Se uma cópia herdada estiver ausente ou danificada, o novo instantâneo copia o arquivo da pasta de trabalho sem alterar a cópia anterior. No limite de capacidade, a rotação verifica os arquivos necessários ao segundo instantâneo mais antigo. Depois de salvar o novo, transforma o segundo em uma base completa com o nome original e exclui apenas o mais antigo. Reserve espaço para uma cópia completa. Nunca exclua manualmente uma pasta da qual dependam outros instantâneos.

Backup, restauração e consolidação compartilham um bloqueio. Verifique quem é o responsável antes de remover um bloqueio antigo. Se a rotação for interrompida, execute o backup de novo. Examine separadamente as cadeias desconectadas. A rotação automática ignora instantâneos incompletos e pastas com outros nomes.

## Consolidação de backups {#consolidation}

Obtenha aprovação explícita antes de executar `node scripts/backup.mjs --compact`. Se outra cadeia depender de algum desses instantâneos, o comando para sem fazer alterações. O comando verifica o último instantâneo completo, salva uma cópia independente e exclui permanentemente todos os instantâneos da cadeia original. Preserva as outras cadeias e as pastas incompletas. Qualquer exclusão adicional exige aprovação separada. Em seguida, execute `npm run backup` para salvar as alterações pendentes.

[testes de recuperação](../../../tests/backup.test.mjs)
