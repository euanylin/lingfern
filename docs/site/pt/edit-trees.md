---
title: "Edição, salvamento e exportação de árvores"
description: "Mova os nós e salve uma cópia editável em JSON. Exporte a árvore em SVG, PNG ou PDF ou insira o código LaTeX em um trabalho acadêmico."
---

1. Abra uma árvore em [Árvore de estrutura](https://lingfern.com/library/trees) e preserve a análise original. Clique duas vezes em um nó para editar o rótulo. Para adicionar ou excluir nós, abra o menu com um clique direito, um toque longo ou `Shift+F10`.
2. Se a opção **Movimento** estiver disponível, ative-a. Arraste um constituinte para o novo nó pai e pressione `Esc` para sair. Confira a posição e a ordem das palavras. Use **Desfazer** se necessário.
3. Com **Guardar**, dê um nome fácil de reconhecer. Abra **Histórico** no topo da [Biblioteca](https://lingfern.com/library). Se os dispositivos guardaram árvores diferentes com o mesmo nome, expanda **Árvores guardadas com este nome noutros dispositivos** e baixe em JSON as cópias que quiser manter.
4. Toque em **Exportar**. Escolha JSON para continuar editando, SVG, PNG ou PDF para slides e LaTeX para um artigo. Se o nome de arquivo sugerido for muito longo, o Lingfern o abrevia e acrescenta um código curto. Você pode mudar o nome antes de salvar sem alterar a árvore.

Em **Exportar**, clique na extensão ao lado do nome do arquivo e escolha **LaTeX**.

- **Inserir a árvore em um artigo** — Selecione **Copiar preâmbulo** e cole o conteúdo antes de `\begin{document}`. Depois selecione **Copiar código da árvore** e cole o código onde a árvore deve aparecer no texto.
- **Compilar a árvore separadamente** — Selecione **Copiar documento completo** e cole o conteúdo em um arquivo `.tex` vazio ou selecione **Baixar** para salvar o mesmo código-fonte. Compile o arquivo com XeLaTeX.

## Verificação de movimentos e dependências {#check}

Em uma árvore de constituintes, ative **Setas de movimento** em **Estilo** para conferir o vestígio e o destino. A opção só aparece se a visualização atual permitir exibir uma relação de movimento ou uma ligação entre nós folha. Em uma árvore de dependências, mover uma palavra muda o núcleo e preserva a ordem das palavras.

Antes de alterar a estrutura, consulte [as regras de edição de cada tipo de árvore](doc:structure-tree).

> [!TIP]
> Rascunhos sem nome ficam só neste aparelho. Dê um nome ou exporte e confira o JSON antes de mudar de dispositivo. Uma imagem não contém todos os dados para editar.
