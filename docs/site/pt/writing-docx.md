---
title: "Compatibilidade do Word na importação e exportação"
description: "Veja quais elementos de um DOCX podem ser editados, que formatação permanece após a exportação e quando é preciso comparar o resultado com o original."
---

Escolha **Arquivos → Abrir** ou arraste um documento do Word para [Escrita](../../../docs/writing.md). O editor paginado lê o pacote do Word diretamente. A pesquisa e a exportação de texto usam uma cópia local em Markdown que pode incluir notas. A filtragem para o assistente mantém o original e a cópia intactos. Se a seleção contiver texto oculto ou não puder ser localizada com certeza no corpo do documento, ela não será enviada.

## Edição e exportação {#editing-and-export}

Use **Inserir → Imagem**, arraste uma imagem para uma página ou cole-a no cursor. A funcionalidade de escrita incorpora arquivos PNG, JPEG, GIF, WebP, BMP e SVG estáticos nos seus formatos originais. Para uma árvore de estrutura, escolha **SVG** no diálogo de exportação da árvore. Os arquivos SVG devem ser autocontidos e não devem ultrapassar 2 MiB. Scripts, animações e recursos externos não são suportados.

Escolha **DOCX** para preservar os arquivos de mídia originais. Utilize um leitor com suporte nativo para o formato embutido. Leitores antigos podem não exibir SVG ou WebP. **Imprimir ou salvar em PDF** utiliza o renderizador de impressão do navegador.

Ao exportar para HTML, RTF ou ODT, as imagens BMP e SVG estáticas são convertidas em PNG. Imagens grandes podem ser reduzidas.

| Conteúdo | Comportamento |
| --- | --- |
| DOCX inalterado | Salvar como Word baixa os bytes originais. |
| Strict Open XML | Na cópia de trabalho, a área de Escrita converte os espaços de nomes Strict compatíveis nos equivalentes de Transitional Open XML. Na primeira edição, preserva o pacote original para permitir a recuperação. |
| Word (.doc) | O navegador converte em DOCX os arquivos binários compatíveis. Ele pode preservar o texto formatado, as tabelas, as seções, os cabeçalhos, os rodapés e as imagens alinhadas com o texto. Guarde o DOC original separadamente. Campos complexos, objetos de desenho, histórico de revisões e layout da página podem mudar. A importação pode falhar se o arquivo estiver criptografado ou protegido contra gravação. |
| DOCX editável | O editor paginado salva o pacote atual do Word. Suporta formatação de parágrafo e de caractere, configuração de página, tabelas, imagens e links. |
| Imagens | Imagens grandes podem ser omitidas do texto Markdown. As imagens incorporadas permanecem no DOCX. Abrir o arquivo não baixa as imagens vinculadas. |
| Extração de texto | Se a conversão para HTML falhar, mas o motor do Word conseguir ler o documento, a área de Escrita usa o corpo do documento como ele aparece após a aceitação das alterações para pesquisar e exportar em Markdown. Nesse caso, ficam de fora formatação, cabeçalhos, rodapés e notas. Qualquer dano ao original, como a falta de um componente das notas de rodapé, pode ainda impedir que outro aplicativo abra a exportação. Use **Editar uma cópia do texto** para criar um novo DOCX a partir do texto recuperado. |
| Edições de texto do assistente | A área de Escrita pode preencher páginas em branco, revisar texto, dividir ou mesclar parágrafos comuns, e inserir títulos, listas, links e tabelas simples. Ela mantém o pacote original para recuperação. Seções inalteradas, cabeçalhos, rodapés e mídia permanecem no arquivo. |
| Texto selecionado | Se o assistente conseguir localizar a seleção com precisão, poderá editar o texto de um link, o texto ao lado de uma imagem ou um trecho com vários estilos. O trecho permanece inalterado se a seleção incluir uma imagem ou seu texto alternativo, ou se houver dúvida sobre qual fonte ou tamanho manter. |
| Formatação pelo assistente | O assistente pode formatar títulos, parágrafos e frases curtas separadamente. Pode alterar a fonte, o tamanho, a ênfase, a cor, o realce, o subscrito ou sobrescrito, o alinhamento, a direção, o espaçamento, os recuos e a paginação. Para configurar a página, o documento deve ter uma única seção e nenhum texto selecionado. |
| Texto fora do corpo | Abra o arquivo na Escrita, desfaça a seleção e indique no pedido o cabeçalho, rodapé, nota de rodapé, nota de fim ou comentário. Especifique se o cabeçalho é o do documento ou o da tabela. O assistente pode receber o texto simples que for possível localizar com segurança e substituir uma expressão que aparece uma só vez em um parágrafo se a formatação for clara. Texto oculto, campos e histórico de revisões ficam de fora. |
| Limites do assistente | Documentos protegidos, campos, revisões, fronteiras de formatação ambíguas e alterações dentro de objetos complexos podem impedir uma escrita segura. A área de Escrita verifica o pacote antes de salvar a edição do assistente. Se a escrita segura falhar, o original permanece inalterado. Revise o texto proposto ou baixe-o no formato Markdown. |
| Gráficos | A área de Escrita cria os tipos mais comuns de gráfico com uma planilha incorporada. Reabra o painel de gráficos para editar as séries, os títulos, a legenda ou as cores. As opções de edição de planilhas externas e gráficos importados complexos são limitadas. |
| Revisão e layout | Arquivos DOCX protegidos e documentos com o controle de alterações (Track Changes) ativado são abertos somente para leitura, com paginação e zoom quando o visualizador oferece esse recurso. Para editar, altere as restrições no aplicativo em que o documento foi criado, se você tiver permissão. |
| Recuperação | Se o editor não carregar, tente de novo. Salve o texto que ainda não enviou antes de selecionar **Recarregar página**. Na visualização somente para leitura, você pode baixar separadamente o DOCX e o texto Markdown salvos. A opção **Editar uma cópia do texto**, quando disponível, cria outro documento com o texto extraído. O layout e os dados de revisão ficam no original. |
| Outros formatos | HTML, RTF, ODT, DOC e a impressão ou exportação em PDF aplicam as opções de fonte e tamanho compatíveis. O resultado depende das fontes e dos glifos disponíveis. Markdown e texto simples não conservam a fonte nem o layout da página. Use DOCX para preservar gráficos editáveis, marcas de revisão e layouts complexos. |

Escolha **Salvar como → Word (.docx) → Salvar** e mantenha o arquivo original. Reabra a exportação no aplicativo de destino. Compare quebras de página, cabeçalhos e rodapés, orientação de seção, campos, alterações rastreadas e rótulos de gráficos com o original. Verifique o layout de impressão com as fontes previstas instaladas.

## Armazenamento local e validação {#local-storage-and-validation}

**Salvar** salva o rascunho atual neste navegador. **Salvar como** cria um arquivo separado. Para mover um documento Word editável, exporte no formato DOCX. Para manter o documento salvo juntamente com o pacote original, quando disponível, use JSON de documento único. Para preservar as versões salvas no dispositivo, use um [backup de Escrita ou de perfil](../../../docs/writing.md#storage-and-exchange).

O [limite de sincronização](../../../docs/writing.md#github-sync) aplica-se à revisão codificada, incluindo pacotes Word e imagens incorporadas. Um documento pode abrir e salvar localmente mesmo se a revisão exceder 220.000 bytes UTF-8. Mantenha uma cópia exportada quando o editor informar uma revisão apenas local.

Os arquivos do Word podem ter até 24.000.000 bytes. Um pacote DOCX pode conter até 350 entradas e ocupar até 32.000.000 bytes depois de descompactado. As versões salvas e os backups de Escrita ou do perfil podem incluir os pacotes original e editado. Se o espaço de trabalho atingir o limite do backup, exporte cada documento separadamente em JSON ou DOCX.

Antes de editar, a área de Escrita compara as [árvores OOXML do EigenPal](https://github.com/eigenpal/docx-editor). Os aplicativos podem usar listas equivalentes de espaços de nomes e ordenar de formas diferentes as propriedades dos trechos de texto. O editor verifica o texto, a formatação e a estrutura e copia do original as partes do pacote que não mudaram. A importação de arquivos DOC binários usa [documents.js](https://github.com/ExaDev/documents.js).

Os arquivos são abertos e editados no dispositivo. Com a sincronização automática ativa, as versões que atendem aos requisitos podem ser enviadas após o salvamento. Confira o texto selecionado, os anexos e o destino antes de enviar uma solicitação a um assistente ou a uma ferramenta externa.
