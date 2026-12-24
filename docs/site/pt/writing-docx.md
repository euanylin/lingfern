---
title: "Compatibilidade do Word na importação e exportação"
description: "Veja quais elementos de um DOCX podem ser editados, que formatação permanece após a exportação e quando é preciso comparar o resultado com o original."
---

Use **Arquivos → Abrir** ou arraste um documento Word para [Escrita](../../../docs/writing.md). O editor paginado lê diretamente o pacote Word. Uma cópia separada em Markdown fornece busca, exportação de texto e contexto do Assistente. Abrir um arquivo não o altera.

## Edição e exportação {#editing-and-export}

Use **Inserir → Imagem**, arraste uma imagem em uma página ou cole-a no cursor. A funcionalidade de escrita incorpora arquivos PNG, JPEG, GIF, WebP, BMP e SVG estáticos nos seus formatos originais. Para uma árvore de estrutura, escolha **SVG** no diálogo de exportação da árvore. Os arquivos SVG devem ser autocontidos e não devem ultrapassar 2 MiB. Scripts, animações e recursos externos não são suportados.

Escolha **DOCX** para manter o meio original. Utilize um leitor com suporte nativo para o formato embutido. Leitores antigos podem não exibir SVG ou WebP. **Imprimir ou salvar em PDF** utiliza o renderizador de impressão do navegador.

| Conteúdo | Comportamento |
| --- | --- |
| DOCX inalterado | Salvar como Word baixa os bytes originais. |
| Estrito Open XML | Mapas de escrita mapeiam namespaces estritos para Transitional Open XML no cópia de trabalho. A primeira edição mantém o pacote original para recuperação. |
| Palavra 97–2003 DOC | O navegador converte arquivos binários suportados para DOCX. Pode manter texto formatado, tabelas, seções, cabeçalhos, pés de página e imagens incorporadas. Mantenha o DOC original separadamente. Campos complexos, objetos de desenho, histórico de revisão e layout de página podem mudar. Arquivos criptografados ou protegidos para escrita podem falhar ao serem importados. |
| DOCX editável | O editor paginado salva o pacote atual do Word. Suporta formatação de parágrafo e de caractere, configuração de página, tabelas, imagens e links. |
| Imagens | Imagens grandes podem ser omitidas do texto Markdown. As imagens incorporadas permanecem no DOCX. Abertura do arquivo não baixa as imagens vinculadas. |
| Extração de texto | Se a conversão para HTML falhar, mas o motor do Word conseguir ler o documento, a funcionalidade de Escrita utiliza o texto principal aceito para busca e exportação para Markdown. Este fallback omite formatação, cabeçalhos, rodapés e notas. Qualquer danos no original, como uma parte de rodapé ausente, pode ainda impedir que outro aplicativo abra a exportação. Use **Editar uma cópia do texto** para criar um novo DOCX a partir do texto recuperado. |
| Edições de texto do assistente | A escrita pode preencher páginas em branco, revisar texto, dividir ou mesclar parágrafos comuns, e inserir títulos, listas, links e tabelas simples. Ela mantém o pacote original para recuperação. Seções inalteradas, cabeçalhos, pés de página e mídia permanecem no arquivo. |
| Formatação do assistente | O Assistente pode aplicar diferentes configurações a títulos, parágrafos e frases curtas. Pode alterar a fonte, o tamanho, a ênfase, a cor, o destaque, o subíndice ou o superíndice, alinhamento, direção, espaçamento, recuos e configurações de paginação. A configuração da página exige uma única seção e não há necessidade de seleção. |
| Texto da palavra fora do corpo | Pergunte explicitamente sobre o cabeçalho, rodapé, notas rodapé, notas finais ou comentários para incluir o texto plano referenciado. O Assistente pode substituir uma frase única dentro de um parágrafo quando a formatação de origem for unambígua. Campos e histórico de revisão são excluídos dessas edições específicas. |
| Limites do assistente | Documentos protegidos, campos, revisões, fronteiras de formatação ambíguas e alterações dentro de objetos complexos podem impedir uma escrita segura. A verificação de escrita analisa o pacote antes de salvar a edição do assistente. Se a escrita segura falhar, o original permanece inalterado. Revise o texto proposto ou baixe-o no formato Markdown. |
| Gráficos | A escrita cria tipos comuns de gráficos com uma planilha incorporada. Reaberta a panela de gráficos, é possível editar as séries, títulos, legenda ou cores. Planilhas externas e gráficos importados complexos têm suporte limitado para edição. |
| Revisão e disposição | Arquivos DOCX protegidos e documentos com Track Changes habilitado abrem para leitura com paginação e zoom quando o renderizador os suporta. Para editar, altere as restrições na aplicação de autorização, se tiver permissão. |
| Recuperação | Se o editor não conseguir abrir um pacote salvo de forma segura, tente novamente ou baixe o DOCX e o Markdown separadamente. Quando **Editar uma cópia do texto** estiver disponível, cria um documento separado a partir do texto extraído. Informações sobre layout e revisão permanecem no original. O JSON portátil inclui os pacotes salvo do Word. |
| Outros formatos | HTML, RTF, ODT, DOC e print/PDF aplicam escolhas suportadas de fonte e tamanho. As fontes e símbolos disponíveis afetam a renderização. Markdown e texto puro transportam texto sem fonte nem layout de página. Use DOCX para preservar gráficos editáveis, revisar marcações e layouts complexos. |

Escolha **Salvar como → Word (.docx) → Salvar** e mantenha o arquivo original. Reabra a exportação no aplicativo de recebimento. Compare quebras de página, cabeçalhos e rodapés, orientação de seção, campos, alterações rastreadas e rótulos de gráficos com o original. Verifique o layout de impressão com as fontes previstas instaladas.

## Armazenamento local e validação {#local-storage-and-validation}

**Salvar** salva o rascunho atual neste navegador. **Salvar como** cria um arquivo separado. Para mover um documento Word editável, exporte no formato DOCX. Para manter o documento salvo juntamente com o pacote original, quando disponível, use JSON de documento único. Para preservar os checkpoints locais, use um [backup de Escrita ou de perfil](../../../docs/writing.md#storage-and-exchange).

O [limite de sincronização](../../../docs/writing.md#github-sync) aplica-se à revisão codificada, incluindo pacotes Word e imagens incorporadas. Um documento pode abrir e salvar localmente mesmo se a revisão exceder 220,000 bytes UTF-8. Mantenha uma cópia exportada quando o editor informar uma revisão apenas local.

Os arquivos Word devem ter no máximo 24,000,000 bytes. Um pacote DOCX pode conter até 350 entradas e expandir para 32,000,000 bytes. Pontos de verificação e backups de escrita ou perfis podem incluir tanto o pacote original quanto o editado. Utilize exportações em JSON ou DOCX de único documento quando um grande espaço de trabalho atingir seu limite de backup.

Escrita compara [árvores OOXML do EigenPal](https://github.com/eigenpal/docx-editor) antes da edição. As listas de namespaces equivalentes e a ordem das propriedades de run podem diferir entre aplicações. O editor verifica texto, formatação e estrutura, e copia partes do pacote inalteradas da fonte. O importação binária DOC utiliza [documents.js](https://github.com/ExaDev/documents.js).

Abrir e editar um arquivo funciona localmente. Com o sincronização automática habilitado, as revisões elegíveis podem ser enviadas após um salvamento. Verifique o texto selecionado, anexos e destino antes de enviar uma solicitação para um assistente ou ferramenta externa.
