---
title: "Escolha do tipo de árvore, da teoria e do analisador"
description: "Selecione uma abordagem teórica e um modelo local, refaça a análise e consulte a árvore atual para identificar o analisador que gerou o resultado."
---

1. Digite uma frase curta em inglês no modo sintático de [Árvore de estrutura](https://lingfern.com/library/trees). Escolha o tipo de árvore e compare as predefinições de **Teoria**.
2. Para adicionar um modelo, abra [Biblioteca](https://lingfern.com/library) → **Conteúdo offline**. Em **Referências**, expanda **Árvore sintática**. Selecione o modelo e inicie o download. As dependências necessárias são selecionadas automaticamente.
3. No editor, abra **Analisador**. Mantenha a seleção automática ou escolha um modelo instalado. Para ignorar os modelos, selecione **Regras integradas**.
4. Em uma árvore gerada sem edições manuais, toque em **Analisar novamente** e confira **Árvore atual**. Instalar ou trocar o modelo preserva a árvore até a nova análise.

## Seleção automática e alternativas {#check}

Em dispositivos compatíveis, os modelos de constituintes em inglês disponíveis são testados na ordem AJ-BERT, Stanza e Charniak. Para dependências, a ordem é Stanza e UDPipe. Para CCG, usa-se Hol-CCG. Se faltarem recursos ou a verificação falhar, o sistema pode recorrer a regras.

O [comparativo de analisadores de inglês](doc:tree-engines) lista os arquivos necessários para cada modelo.

> [!TIP]
> AJ-BERT e os dois pacotes Stanza dependem de UDPipe. A escolha fica salva localmente por perfil e tipo de árvore. Guarde as edições manuais em uma cópia antes de comparar.
