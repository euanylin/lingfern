---
title: "Construção e análise de árvores sintáticas em inglês"
description: "Analise “The birds sing.” em árvores de constituintes e de dependências. Identifique os sintagmas nominal e verbal e a relação entre sujeito e verbo."
---

1. Abra [Árvore de estrutura](https://lingfern.com/library/trees). Se o título mostrar **Árvore morfológica**, toque nele para mudar para **Árvore sintática**. Escolha uma árvore de constituintes.
2. Digite `The birds sing.` e pressione `Enter`. Para uma quebra de linha, use `Shift+Enter`.
3. Leia as palavras na base da árvore. Confira a ordem e o ponto final. Siga os ramos para ver `The birds` formando um sintagma nominal e `sing` no sintagma verbal.
4. Em **Analisador**, veja **Árvore atual** para identificar o analisador usado. Para guardar o resultado, escolha **Guardar** e dê um nome à árvore.

![Árvore de constituintes de The birds sing. com The e birds no mesmo ramo](/docs-media/pt/syntax.webp)

## Constituintes e dependências {#check}

Os ramos de `The` e `birds` se encontram no nó `NP`. Todo esse sintagma nominal exerce a função de sujeito. No mesmo nível, `VP` indica o sintagma verbal.

Passe para a árvore de dependências. O rótulo `nsubj` indica que `birds` é o sujeito de `sing`. O rótulo `det` identifica `The` como determinante de `birds`.

Para comparar resultados, [confira qual analisador foi usado](doc:parsers). Para incluir a árvore em um artigo, [edite os nós e exporte o código LaTeX](doc:edit-trees).

> [!TIP]
> O inglês pode ser analisado localmente. Quando o idioma ou tipo de árvore não tem analisador local, pressionar Enter pode enviar o texto ao assistente configurado. Leia o aviso antes.
