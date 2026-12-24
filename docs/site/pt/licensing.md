---
title: "Licenças do código, da documentação e dos materiais do Lingfern"
description: "Identifique as condições aplicáveis às criações originais e aos recursos de terceiros e as atribuições necessárias para reutilizar modelos, textos, imagens e gravações."
---

O código, a documentação, os materiais de aprendizagem e a arte do Lingfern não compartilham uma mesma licença. Os termos seguintes aplicam-se apenas aos direitos controlados pelos respectivos contribuidores do Lingfern. A presença de um ficheiro neste repositório não estabelece propriedade nem substitui uma notificação mais específica.

## Escopo de cada licença {#what-each-licence-covers}

| Material | Termos |
|---|---|
| Software autorizado por Lingfern, incluindo lógica de programa, ferramentas de build e preparação, testes, estilos e configuração funcional | [Licença Apache 2.0](../../../LICENSE). Mantenha as notificações de direitos autorais, licença e atribuição aplicáveis. Códigos de terceiros incorporados mantêm seus próprios termos. |
| Documentação autorizada por Lingfern e texto não codificado original, incluindo interfaces, textos instrucionais e explicatórios originais | [CC BY 4.0](../../../LICENSES/CC-BY-4.0.txt). Atribua os contribuidores e o projeto, inclua o link para a licença e indique as alterações. O software que contém uma string é licenciado separadamente como código. |
| Código de terceiros, dicionários, passagens, citações, gravações, transcrições, fontes, modelos e saídas sujeitos a termos separados | Os termos aplicáveis por fonte ou por componente. As licenças do Lingfern não os substituem nem removem as restrições existentes. O material de domínio público não adquire aqui nenhuma nova restrição. |
| Nome, símbolo e ícones de marca derivados do Lingfern | A política separada [de marca](../../../BRAND.md). Essas obras não recebem uma concessão geral Apache ou CC BY. |

As traduções de obras de terceiros e textos citados não são automaticamente conteúdo proprietário da Lingfern. As restrições existentes sobre a fonte, contribuinte, edição e territorial permanecem em vigor. O registro de preparação incluído não implica, por si só, que a fonte foi aprovada para distribuição ou uso em uma aula.

## Atribuição {#attribution}

Projeto: **Lingfern**  
Contribuidores: **Contribuidores do Lingfern**  
Link do projeto: **https://lingfern.com**  
Repositório de origem: **https://github.com/euanylin/lingfern**

Use o link do projeto na atribuição. Veja o [guia de dados e privacidade](../../../README.md#readme-privacy) para os limites do serviço.

Para software licenciado com Apache, preserve as notificações exigidas pela licença e pelo [NOTICE](../../../NOTICE) fornecido. A NOTIFICAÇÃO inclui o nome Lingfern e o link do projeto como atribuição informativa. Não exige badge, publicidade ou aprovação prévia, e não inclui restrições para uso comercial ou outras condições de licenciamento.

Para documentação e conteúdo não codificado sob licença CC BY, um crédito prático é:

> Baseado no Lingfern pelos contribuidores do Lingfern — <https://lingfern.com> — CC BY 4.0: <https://creativecommons.org/licenses/by/4.0/>. Alterações: descreva as suas alterações.

Use a atribuição adequada ao meio sob a licença real. Este exemplo não é texto obrigatório nem uma endorse. Não deve substituir a creditação devido a um autor de terceiro.

A notificação de direitos autorais “2026 contribuidores do Lingfern” identifica contribuições controladas pelo projeto. Ela não afirma a propriedade de trabalhos de terceiros nem identifica uma entidade jurídica separada.

## Material de terceiros {#third-party-material}

Ao redistribuir materiais, mantenha os créditos originais, os arquivos de licença e os avisos de cada fonte. Consulte primeiro os [avisos de conteúdo e dependências de execução](../../../public/THIRD_PARTY_NOTICES.md) e os [avisos de dependências de desenvolvimento](../../../Dependency_Notices.md). Em seguida, confira os avisos que acompanham o texto, o dicionário ou a gravação.

O [catálogo de créditos](../../../content/about-credits.json) registra as dependências diretas, os componentes incluídos no pacote, suas funções, os repositórios de onde vêm esses componentes e os identificadores de licenças. Esse catálogo serve como base para a página de informações sobre o produto e para as notificações geradas sobre os componentes. O [pacote de anotações do parser](../../../public/THIRD_PARTY_NOTICES.md#vendored-and-adapted-components) relaciona as fontes dos componentes com as informações necessárias para a compreensão do funcionamento dos mesmos.

O [índice de pacotes indireto](../../../content/about-packages.json) lista os pacotes encontrados nas builds de aplicativo e de trabalhador. Um pacote pode ter várias entradas sob o seu nome quando cópias embaladas diferentes carregam avisos separados. As [notificações de dependências instaladas](../../../public/THIRD_PARTY_NOTICES.md) também mantêm os registros para pacotes instalados omitidos do código em execução.

| Componente | Registros de origem e adaptação |
| --- | --- |
| Controles de layout e editor do Word | [HarfBuzz](../../../public/licenses/@docx-editor.dev__core@2.43.0/licenses/HarfBuzz-COPYING.txt), [harfbuzzjs](../../../public/licenses/@docx-editor.dev__core@2.43.0/THIRD_PARTY_NOTICES.md), [Material Symbols](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/MaterialSymbols-NOTICE.md) e [shadcn/ui](../../../public/licenses/@docx-editor.dev__react@2.43.0/licenses/shadcn-ui-MIT.md). |
| Renderização DOT | [HPCC WebAssembly](../../../public/licenses/@hpcc-js__wasm-graphviz@1.32.1/THIRD-PARTY-NOTICES.txt) inclui componentes Graphviz, Expat, zlib e Emscripten. |
| Analisadores ingleses opcionais | [Constituição Stanza](../../../public/resources/tree-stanza-v1/README.md), [dependência Stanza](../../../public/resources/tree-dependency-v1/README.md) e [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Ambos os pacotes Stanza referem-se a termos separados para seus vetores de palavras. |
| Dicionários incorporados de formação de palavras | [Inglês](../../../public/licenses/english-morphology/README.md), [Francês](../../../public/licenses/french-morphology/README.md), [Italiano, Espanhol e Português](../../../public/licenses/romance-morphology/README.md), [Alemão, Rússo, Polonês, Húngaro e Finlandês](../../../public/licenses/paradigm-morphology/README.md), [Malaio e Indonésio](../../../public/licenses/malindo-morphology/README.md), [Turco](../../../public/licenses/turkish-morphology/README.md) e [os outros 13 idiomas](../../../public/licenses/multilingual-morphology/README.md). |
| Validação de esquema JSON no navegador | [@cfworker/json-schema](../../../public/licenses/@cfworker__json-schema@4.1.1/LICENSE.md), incluído com o SDK MCP. |

O pacote opcional [AJ-BERT pack](../../../public/resources/tree-aj-bert-v1/README.md) contém a [notificação BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt), os [termos Apache-2.0 para BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) e uma [descrição da conversão](../../../public/resources/tree-aj-bert-v1/NOTICE.txt). Utiliza os arquivos e o modelo [UDPipe](../../../public/resources/tree-parser-v1/README.md) instalados separadamente e pode recorrer a [Charniak](../../../public/resources/tree-constituency-v1/README.md). Mantenha os termos de cada componente. Antes da distribuição comercial, verifique a proveniência real da distribuição e dos dados de treinamento separadamente. Essas notificações não conferem acesso aos dados do Penn Treebank.

O editor de árvore de estrutura utiliza o modelo extra-pequeno do [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) para detecção de idioma em dispositivos. O seu [licença Apache-2.0](../../../public/licenses/eld@2.1.1/LICENSE) é incluído com o aplicativo. Os exports em PDF podem conter o Fern Tree Bold, um subconjunto renomeado do [DejaVu Sans Bold 2.37](https://dejavu-fonts.github.io/). Veja o [direito autoral e licença da fonte](../../../public/licenses/fern-tree/LICENSE).

A exportação de árvores para LaTeX usa subconjuntos renomeados de Noto Sans, Noto Sans CJK SC e Plangothic. [Direitos autorais das fontes e SIL Open Font License](../../../public/licenses/fern-tree-latex/OFL.txt).

O [algoritmo original em Java tidy-tree](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) declara seu código em domínio público no cabeçalho da fonte. A [versão em JavaScript usada por Lingfern](https://github.com/stetrevor/non-layered-tidy-tree-layout) declara a licença MIT, e o [aviso original MIT](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE) é mantido.

<a id="pending-provenance-checks"></a>

### Origem das regras de identificação do núcleo do sintagma {#phrase-head-rule-provenance}

O Lingfern utiliza heurísticas baseadas em cabeçalhos de frase, derivadas de categorias gramaticais e posição de constituintes. As diretrizes de delimitação do Penn Treebank II descrevem o vocabulário de rótulos. [Implementação de cabeçalho de frase](../../../src/shared/tree-forms.ts) · [Diretrizes do Penn Treebank II](https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf)

Dados, credenciais e evidências privadas do aprendizado não estão licenciados para publicação mediante esses termos. A fonte pública não confere acesso a registros de aprendizado ou serviços conectados de um usuário.

## Textos das licenças {#licence-texts}

Os textos padrão são preservados inalterados em [LICENSE](../../../LICENSE) e [LICENSES/CC-BY-4.0.txt](../../../LICENSES/CC-BY-4.0.txt). Seus termos, juntamente com as notificações específicas aplicáveis, são autorizados. Nenhum outro condição do projeto os sobrepõe.
