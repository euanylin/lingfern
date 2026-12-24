---
title: "Edição, salvamento e exportação de árvores"
description: "Mova os nós e salve uma cópia editável em JSON. Exporte a árvore em SVG, PNG ou PDF ou insira o código LaTeX em um trabalho acadêmico."
---

1. Abra uma árvore em [Árvore de estrutura](https://lingfern.com/library/trees) e preserve a análise original. Clique com o botão direito ou mantenha um nó pressionado para editar rótulos, adicionar ou excluir nós.
2. Ative **Movimento**, arraste um constituinte para o novo nó pai e pressione `Esc` para sair. Confira a posição e a ordem das palavras. Use **Desfazer** se necessário.
3. Com **Guardar**, dê um nome fácil de reconhecer. Procure a árvore no histórico no alto de [Biblioteca](https://lingfern.com/library).
4. Toque em **Exportar**. Escolha JSON para continuar editando, SVG, PNG ou PDF para slides e LaTeX para um artigo. Nomes de arquivo longos são abreviados na exportação e recebem um código curto. Você pode mudar o nome antes de salvar sem alterar a árvore.

Em **Exportar**, clique na extensão ao lado do nome do arquivo e escolha **LaTeX**.

- **Inserir a árvore em um artigo** — Selecione **Copiar preâmbulo** e cole o conteúdo antes de `\begin{document}`. Depois selecione **Copiar código da árvore** e cole o código onde a árvore deve aparecer no texto.
- **Compilar a árvore separadamente** — Selecione **Copiar documento completo** e cole o conteúdo em um arquivo `.tex` vazio ou selecione **Baixar** para salvar o mesmo código-fonte. Compile o arquivo com XeLaTeX.

## Verificação de movimentos e dependências {#check}

Em árvores de constituintes, ative **Setas de movimento** em **Estilo** para comparar o vestígio e o destino. Em árvores de dependências, mover muda o núcleo e preserva a ordem das palavras.

Antes de alterar a estrutura, consulte [as regras de edição de cada tipo de árvore](doc:structure-tree).

> [!TIP]
> Rascunhos sem nome ficam só neste aparelho. Dê um nome ou exporte e confira o JSON antes de mudar de dispositivo. Uma imagem não contém todos os dados para editar.
