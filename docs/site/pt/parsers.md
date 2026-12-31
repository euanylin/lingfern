---
title: "Escolha do tipo de árvore, da teoria e do analisador"
description: "Selecione uma abordagem teórica e um modelo local, refaça a análise e consulte a árvore atual para identificar o analisador que gerou o resultado."
---

1. Digite uma frase curta em inglês no modo sintático de [Árvore de estrutura](https://lingfern.com/library/trees). Escolha Constituintes, X-barra ou Estrutura sintagmática nua e pressione Enter. Compare as predefinições de **Teoria**.
2. Para adicionar um modelo, abra [Biblioteca](https://lingfern.com/library) → **Conteúdo offline**. Em **Referências**, expanda **Árvore sintática**. Selecione o modelo e inicie o download. As dependências necessárias são selecionadas automaticamente.
3. No editor, abra **Analisador**. Mantenha a seleção automática ou escolha um modelo instalado. Para ignorar os modelos, selecione **Regras integradas**.
4. Em uma árvore gerada sem edições manuais, toque em **Analisar novamente** e confira **Árvore atual**. Instalar ou trocar o modelo preserva a árvore até a nova análise.

## Seleção automática e alternativas {#check}

Para árvores de constituintes em inglês, o editor escolhe antes da análise o primeiro modelo compatível e disponível na ordem AJ-BERT, Stanza e Charniak. Se o AJ-BERT falhar após o início da análise, o editor pula o Stanza nessa tentativa e tenta o Charniak, se estiver instalado. Para dependências, o Stanza tem prioridade sobre o UDPipe. Para CCG, usa-se o Hol-CCG. Se faltarem recursos ou a verificação falhar, o editor pode recorrer às regras integradas.

O [comparativo de analisadores de inglês](doc:tree-engines) lista os arquivos e as dependências necessários para cada modelo.

> [!TIP]
> AJ-BERT e os dois pacotes Stanza dependem de UDPipe. A escolha fica salva localmente por perfil e tipo de árvore. Guarde as edições manuais em uma cópia antes de comparar.
