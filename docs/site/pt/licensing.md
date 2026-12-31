---
title: "Licenças do código, da documentação e dos materiais do Lingfern"
description: "Identifique as condições aplicáveis às criações originais e aos recursos de terceiros e as atribuições necessárias para reutilizar modelos, textos, imagens e gravações."
---

O código, a documentação, os materiais de aprendizagem e a arte do Lingfern não compartilham uma mesma licença. Os termos seguintes aplicam-se apenas aos direitos controlados pelos respectivos contribuidores do Lingfern. A presença de um arquivo neste repositório não comprova a titularidade nem substitui um aviso mais específico.

## Escopo de cada licença {#what-each-licence-covers}

| Material | Condições de uso |
|---|---|
| Software desenvolvido pelo Lingfern, incluindo lógica de programa, ferramentas de build e preparação, testes, estilos e configuração funcional | [Licença Apache 2.0](../../../LICENSE). Mantenha os avisos de direitos autorais, licença e atribuição aplicáveis. Códigos de terceiros incorporados mantêm seus próprios termos. |
| Documentação escrita pelo Lingfern e textos originais que não fazem parte do código, incluindo os textos originais da interface, as instruções e as explicações | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Dê crédito aos colaboradores e ao projeto, inclua o link para a licença e indique as alterações. O software que contém uma sequência de texto tem uma licença separada para o código. |
| Código de terceiros, dicionários, passagens, citações, gravações, transcrições, fontes, modelos e saídas sujeitos a termos separados | Os termos aplicáveis por fonte ou por componente. As licenças do Lingfern não os substituem nem removem as restrições existentes. O material de domínio público não adquire aqui nenhuma nova restrição. |
| O nome, o símbolo e os ícones derivados da marca Lingfern | Aplica-se a [política de marca](../../../BRAND.md) específica. Essas obras não recebem uma autorização geral sob as licenças Apache ou CC BY. |

As traduções de obras de terceiros e os textos citados não pertencem automaticamente ao Lingfern. As restrições existentes relativas à fonte, aos colaboradores, à edição e ao território permanecem em vigor. O registro de preparação incluído não implica, por si só, que a fonte foi aprovada para distribuição ou uso em uma aula.

## Atribuição {#attribution}

Projeto: **Lingfern**  
Colaboradores: **Lingfern contributors**\
Link do projeto: **https://lingfern.com**  
Repositório de origem: **https://github.com/euanylin/lingfern**

Use o link do projeto na atribuição. Veja o [guia de dados e privacidade](../../../README.md#readme-privacy) para os limites do serviço.

Para o software sob a licença Apache, mantenha os avisos exigidos pela licença e o arquivo [NOTICE](../../../NOTICE) que acompanha o software. O nome Lingfern e o link do projeto em NOTICE servem como informação de autoria. NOTICE não exige selo, publicidade ou aprovação prévia, nem acrescenta restrições ao uso comercial ou outras condições de licença.

Este é um exemplo de atribuição para a documentação e os textos originais fora do código cobertos pela licença CC BY.

> Baseado no Lingfern pelos contribuidores do Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Alterações: descreva as suas alterações.

Adapte a atribuição ao meio e à licença aplicável. A redação deste exemplo é opcional e não implica endosso. Ela não substitui o crédito devido a autores de obras de terceiros.

O aviso de direitos autorais “2026 Lingfern contributors” identifica as contribuições sob controle do projeto. Ele não reivindica a propriedade de obras de terceiros nem identifica uma entidade jurídica distinta.

## Material de terceiros {#third-party-material}

Ao redistribuir materiais, mantenha os créditos originais, os arquivos de licença e os avisos de cada fonte. Consulte primeiro os [avisos de conteúdo e dependências de execução](../../../public/THIRD_PARTY_NOTICES.md) e os [avisos de dependências de desenvolvimento](../../../Dependency_Notices.md). Em seguida, confira os avisos que acompanham o texto, o dicionário ou a gravação.

O [catálogo de créditos](../../../content/about-credits.json) registra as dependências diretas, os componentes incluídos, suas funções, os repositórios de origem e os identificadores de licença. O catálogo fornece os dados para a página Sobre e para os avisos gerados sobre os componentes. As [notas dos pacotes de análise sintática](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) indicam as fontes e os avisos preservados dos mecanismos, modelos e ambientes de execução.

O [índice de pacotes indiretos](../../../content/about-packages.json) lista os pacotes incluídos nas compilações do aplicativo e do Worker. Um pacote pode aparecer várias vezes se as cópias incluídas tiverem avisos diferentes. Os [avisos de dependências instaladas](../../../public/THIRD_PARTY_NOTICES.md) também mantêm os registros dos pacotes instalados que ficaram fora do código em execução.

| Componente | Registros de origem e adaptação |
| --- | --- |
| Diagramação de documentos do Word e controles do editor | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) e [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Renderização DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) inclui componentes Graphviz, Expat, zlib e Emscripten. |
| Analisadores opcionais para o inglês | [Análise de constituintes com Stanza](../../../public/resources/tree-stanza-v1/README.md), [análise de dependências com Stanza](../../../public/resources/tree-dependency-v1/README.md) e [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Os vetores de palavras dos dois pacotes Stanza têm condições de uso próprias. |
| Dicionários integrados de formação de palavras | [Inglês](../../../public/licenses/english-morphology/README.md), [francês](../../../public/licenses/french-morphology/README.md), [italiano, espanhol e português](../../../public/licenses/romance-morphology/README.md), [alemão, russo, polonês, húngaro e finlandês](../../../public/licenses/paradigm-morphology/README.md), [malaio e indonésio](../../../public/licenses/malindo-morphology/README.md), [turco](../../../public/licenses/turkish-morphology/README.md) e [outros 13 idiomas](../../../public/licenses/multilingual-morphology/README.md). |
| Validação de esquema JSON no navegador | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), incluído com o SDK MCP. |

O [pacote opcional AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) inclui o [aviso BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), os [termos Apache-2.0 do BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) e uma [descrição da conversão](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Usa os [arquivos e o modelo UDPipe](../../../public/resources/tree-parser-v1/README.md) instalados separadamente e pode recorrer ao [Charniak](../../../public/resources/tree-constituency-v1/README.md) se necessário. Preserve os termos de cada componente. Antes de uma distribuição comercial, examine separadamente o conteúdo a ser distribuído e a origem dos dados de treinamento. Esses avisos não concedem acesso aos dados do Penn Treebank.

O editor de árvores de estrutura usa o modelo extra-small do [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) para identificar o idioma no dispositivo. A [licença Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) acompanha o aplicativo. Os arquivos PDF exportados podem incorporar o Fern Tree Bold, um subconjunto renomeado do [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Consulte os [direitos autorais e a licença da fonte](../../../public/licenses/fern-tree/LICENSE).

A exportação de árvores para LaTeX usa subconjuntos renomeados de Noto Sans, Noto Sans CJK SC e Plangothic. [Direitos autorais das fontes e SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

O cabeçalho do arquivo-fonte do [algoritmo tidy-tree original em Java](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) declara que o código está em domínio público. A [versão em JavaScript usada pelo Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) indica a licença MIT. O [aviso MIT original](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) foi mantido.

<a id="pending-provenance-checks"></a>

### Origem das regras de identificação do núcleo do sintagma {#phrase-head-rule-provenance}

O Lingfern identifica o núcleo de cada sintagma com heurísticas próprias baseadas nas categorias gramaticais e na posição dos constituintes. As diretrizes de anotação com colchetes do Penn Treebank II descrevem os rótulos usados. [Implementação da escolha do núcleo](../../../src/shared/tree-forms.ts) · [Diretrizes do Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Estes termos não autorizam a publicação de dados privados de aprendizagem, credenciais ou evidências privadas. O código-fonte público não dá permissão para acessar os registros de aprendizagem ou serviços conectados de um usuário.

## Textos das licenças {#licence-texts}

Os textos originais estão preservados sem alterações em [LICENSE](../../../LICENSE) e [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Prevalecem seus termos e os avisos específicos aplicáveis. Nenhuma condição adicional do projeto se sobrepõe a eles.
