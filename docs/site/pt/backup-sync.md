---
title: "Backup do perfil e sincronização com o GitHub"
description: "Exporte o perfil em ZIP e confira os dados sincronizados. Prepare separadamente as árvores sem nome, as versões dos documentos e os recursos offline."
---

1. No aparelho antigo, abra [Configurações](https://lingfern.com/settings) → **Backup**. Confira o perfil e toque em **Baixar backup**. Para recuperar respostas alternativas offline, marque **Salvar respostas alternativas e dicas por questão (versões antigas não importam este ZIP)**. Dê um nome fácil de reconhecer ao ZIP e guarde-o em segurança. Ele não é criptografado.
2. Exporte as árvores sem nome e as árvores importantes em JSON e os documentos grandes do Word em DOCX. Use **Cópia criptografada das chaves** para as chaves. Reinstale pacotes e áudios no novo aparelho.
3. Importe o ZIP na área de backup do novo aparelho. Confira o nome do perfil e as quantidades. A prévia conta uma única vez cada resposta disponível, cada material consultado e cada favorito, mesmo que o ZIP contenha uma cópia local e outra sincronizada. Restaure os dados em um perfil separado e verifique o histórico, os favoritos, os documentos e as revisões.
4. Nas Configurações, escolha **Conectar GitHub**. Se tiver de escolher um perfil, selecione **Copiar perfil atual para esta conta** para sincronizar uma cópia dos dados atuais ou acabados de restaurar. **Mudar para perfil da conta** abre o perfil da conta sem juntar os dados locais.
5. Se o repositório já estiver associado, verifique o nome e o estado da sincronização. Para a primeira associação, crie um repositório **privado** dedicado com um ficheiro README. Autorize a GitHub App a aceder apenas a esse repositório. Volte às Configurações, escolha **Buscar repositórios autorizados**, selecione o repositório e escolha **Verificar repositório**. Reveja os dados antes de escolher **Confirmar vínculo**. A sincronização automática pode começar assim que escolher o perfil ou confirmar o vínculo.
6. Se o repositório pertencer a outro perfil, mude para esse perfil ou escolha outro repositório. Com ligação à Internet e a sincronização automática ativa, escolha **Sincronizar agora** e verifique a hora em **Última sincronização concluída**.

![Opções para baixar ou restaurar um backup abaixo do perfil atual](/docs-media/pt/backup-sync.webp)

## Conferência dos dados transferidos {#check}

Abra nos dois aparelhos uma resposta enviada, um favorito e um documento e compare. O ZIP não inclui conversas com o assistente nem rascunhos de árvores sem nome. A sincronização automática também deixa de fora parte do histórico de escrita.

Para recuperar um trecho específico, [consulte o histórico de versões](doc:restore) no dispositivo anterior.

Conclua a sincronização no primeiro dispositivo antes de passar para o outro. É possível combinar alterações em lacunas, células de tabela, pares ou partes diferentes de uma resposta escrita. Nas questões de ordenação, a sequência inteira é sincronizada.

Se dois dispositivos alterarem o mesmo campo, um número sublinhado na **Folha de respostas** indica que há outra resposta disponível. Antes de enviar o exercício, abra **Outras respostas sincronizadas** na questão e escolha **Usar esta resposta** para substituir apenas esse campo.

- Por padrão, a caixa da etapa 1 fica desmarcada. O ZIP comum guarda o rascunho atual e, se houver espaço, as dicas abertas por questão e a opção de usar o idioma do navegador. Após a restauração, sincronize novamente para recuperar as alternativas. Se faltarem registros ou o aplicativo estiver desatualizado, algumas podem não aparecer.
- Se marcar a caixa, o ZIP também salva as alternativas visíveis e as dicas abertas em cada questão dos exercícios em andamento. Esses dados são mantidos mesmo se você compactar os arquivos novamente. Após a restauração, você pode escolher outra resposta offline sem sincronizar de novo. A opção não altera quais dados são enviados.

Ao compactar novamente um ZIP comum, você pode perder as referências que ligam os rascunhos às versões sincronizadas anteriores. Se marcar a caixa da etapa 1, o ZIP ampliado mantém essas referências mesmo após uma nova compactação. Guarde o original se depois exportar um ZIP comum. Se não for possível combinar um rascunho restaurado com segurança, ele fica neste dispositivo e a cópia sincronizada permanece intacta. Compare as duas antes de enviar as respostas.

Se você enviar a mesma prática em dois dispositivos, o Lingfern exclui das estatísticas as questões com respostas conflitantes. Se faltar uma resposta original, alguns conflitos podem passar despercebidos.

Se uma questão aparece como respondida e pulada ao mesmo tempo e o resumo das questões puladas é válido, ela fica fora das estatísticas até que o conflito seja resolvido. No ZIP comum, o resumo opcional fica no comentário da entrada `syncEvents.json` e pode se perder ao compactar os arquivos novamente. Se houver um resumo, o ZIP ampliado o salva em `recovery.json` e o mantém mesmo após uma nova compactação.

Se a exclusão de alguns registros impedir o envio da prática, selecione o título no [Histórico](doc:resume) para baixar as respostas restantes.

Se você excluir uma prática ou um teste em outro dispositivo ou escolher **Recomeçar** nele, a sincronização também removerá o registro anterior daqui. Só a aba que continua aberta mantém temporariamente as respostas que você editou nela e não enviou. Antes de sair, escolha **Baixar resposta atual**. O download não restaura nem sincroniza o registro de novo. Testes vinculados ao dispositivo não oferecem essa opção.

Quando termina um teste associado a um dispositivo, a sincronização pode enviar o resumo dos resultados, os enunciados e as respostas entregues. O teste completo e o áudio instalado ficam no dispositivo original.

> [!TIP]
> O ZIP do perfil inclui as criações e imagens do companheiro do dia. A sincronização pode enviar esses itens para o repositório privado junto com os textos dos exercícios, as perguntas, as respostas de referência, seus rascunhos e respostas enviadas, os documentos compatíveis e as conversas salvas. As lições importadas de grande dimensão podem não ser transferidas na íntegra. Guarde os dados antigos e o backup até concluir a conferência.
