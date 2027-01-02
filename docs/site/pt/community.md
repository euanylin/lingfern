---
title: "Cursos comunitários em ZIP e acesso offline"
description: "Confira as fontes, licenças, atribuições e condições de importação do ZIP. Encontre textos e gravações por tema."
---

## Instalar um arquivo ZIP {#installing-a-zip}

Na [Biblioteca](https://lingfern.com/library), selecione **Importação de recursos → Importar ZIP**. Escolha até 100 arquivos de no máximo 100 MiB cada. O Lingfern confere a quantidade e o tamanho dos arquivos e depois verifica e instala um por vez. Se ocorrer um erro ou você cancelar a operação, os pacotes já instalados continuam disponíveis. Confira o total instalado e importe de novo apenas os que faltam.

Cada perfil permite até 100 pacotes personalizados de leitura e 100 de compreensão oral. Um ZIP com os dois tipos de corpus conta para ambos os limites. Ao atingir um limite, abra **Lições instaladas**, escolha **Remover** ao lado do pacote e confirme. Essa ação remove o pacote inteiro do perfil, incluindo aulas e arquivos de mídia. O histórico de estudos e os outros perfis permanecem intactos.

| O que você tem | Onde usá-lo |
| --- | --- |
| Um ZIP de um tema ou de uma aula da comunidade | Importe o arquivo original no perfil que utilizará as aulas. Mantenha o ZIP para recuperação. |
| ZIP do catálogo público de downloads atual | Importe o ZIP sem recriá-lo. O navegador confere o pacote com o catálogo e verifica cada arquivo. Os perfis desse navegador compartilham os recursos públicos instalados. |
| Recurso com a indicação **Apenas download direto, sem ZIP** | Selecione o recurso em **Conteúdo offline** e escolha **Baixar**. Isso vale para o AJ-BERT, os dois pacotes do Stanza e o Hol-CCG. |
| Arquivo do perfil, de Escrita ou do companheiro | Restaure em [Backup](../../../README.md#readme-backup), em [Escrita](../../../docs/writing.md#storage-and-exchange) ou no [editor do companheiro](../../../docs/growth.md), respectivamente. |

## Formato ZIP dos cursos comunitários {#building-a-community-lesson-zip}

Consulte o [pacote de exemplo testado](../../../tests/communityPack.test.ts) e o [esquema das lições](../../../src/shared/content.ts). Coloque os arquivos JSON em UTF-8 na raiz do ZIP. Use Store ou Deflate. Inclua cada arquivo de mídia com seu caminho, sem criar uma pasta externa nem entradas separadas para diretórios. O [validador](../../../src/data/communityPack.ts) aceita até 2.000 entradas e um total de 300 MiB após a descompactação.

| Arquivo | Conteúdos necessários |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Defina `format` como `lingfern-community-content` e `language` como `en`. Use o valor de `version` indicado no [manifesto de exemplo](../../../tests/fixtures/community-zip.ts). O `id` deve ter de 1 a 64 caracteres (a–z, 0–9 e hífens) e começar com uma letra ou um dígito. Informe em `levels` os níveis das aulas e em `materialCount` o total de materiais de todas as aulas. Em `files`, associe a cada um dos demais caminhos o tamanho do arquivo sem compressão em `bytes` e o hash `sha256` em hexadecimal com letras minúsculas. |
| `sources.json` (≤ 1 MiB) | Liste de 1 a 100 fontes com IDs exclusivos. Para cada fonte, informe `id`, `title`, `author`, `license` e `attribution`. Se incluir `sourceUrl`, use HTTPS. |
| `lessons.json` | Até 5 MiB, 50 aulas com IDs únicos e 100 materiais no total. Cada aula requer um `sourceId` válido, os campos `teaching` e `workedExample` e pelo menos dois materiais, cada um com seu `rootId`. Inclua exatamente três dicas em `hints` para cada questão do primeiro material. Os campos multilíngues exigem as três chaves `en`, `zh-Hans` e `zh-Hant`. A lista só pode ficar vazia se o pacote incluir um corpus validado de leitura ou de compreensão oral. |
| Entradas opcionais | `dictionary.json` (≤ 1 MiB) pode conter até 1.000 entradas com um termo, definição, exemplo e ID de fonte. Inclua no conteúdo uma referência a cada arquivo de mídia. O hash deve coincidir com o do manifesto. Utilize caminhos como `media/clip-1.mp3` (≤ 20 MiB) ou `media/map.png` (≤ 2 MiB). |

Ao preparar `lessons.json`, omita `generation` e o campo `quantity` de cada material. Os campos presentes passam por validação. Na importação, `generation` é ignorado e `quantity` só é mantido se todos os materiais da lição incluírem um relatório de quantidade de questões.

Em cada aula, os IDs dos materiais, os valores de `rootId` e os IDs das questões devem ser únicos em cada categoria. Os limites em unidades de código UTF-16 são 160 para os IDs dos materiais, 85 para `rootId` antes da importação e 80 para os IDs das questões e `variantGroup`.

As opções de resposta, os trechos de apoio, as etapas a ordenar e os rótulos das linhas devem ser distintos dentro de cada categoria. Acrescentar espaços não basta. Para cada lacuna, indique a posição exata da palavra ou expressão no original. Todas as respostas aceitas devem respeitar o limite de palavras dessa lacuna.

Nos exercícios de completar frases, preencher lacunas e completar tabelas, mantenha em `answer` a grafia original das palavras e dos números, incluindo hífenes facultativos, quebras de largura zero e marcas de direção. Em geral, inclua a forma original em `accepted` e acrescente a visível apenas se a correção as distinguir. Cada entrada deve conter carateres visíveis. Preserve o texto de origem para manter as posições das citações. Evite carateres de controlo como `NUL`. Deve ser possível distinguir as opções e escrever as respostas sem carateres invisíveis entre as letras latinas ou os algarismos.

Em `completion`, cite o número completo, incluindo o sinal. Se o texto contém `12 500` e você cita apenas `500`, a importação falha. Diferencie o separador decimal árabe `٫` do separador de milhar `٬`. Se acrescentar a forma visível em separado, substitua nessa forma `٫` por `.` e `٬` por `,`. `-US $5` e `US$-5` contam como a mesma resposta, então inclua apenas uma das formas em `accepted`. O número misto `2½` também pode ser escrito como `2 1/2`. A fração `21/2` representa vinte e um meios.

Ao citar `1.2e−3`, inclua o expoente. Distinga `10³` de `103`. Ao completar frases ou preencher lacunas, se a resposta for `£5`, a correção aceita `5` e rejeita `€5`. A correção distingue `5%`, `5‰` e `5°`. Em `completion` e `gap-fill`, se um número aparecer com unidades diferentes, indique a ocorrência exata. Mesmo que faltem apenas os algarismos, vale a unidade ao lado. Se o símbolo de moeda, proporção ou grau entrar em conflito com o texto, a importação será bloqueada. Se em `USD 5` faltar apenas o `5`, a resposta `$5` está correta e `€5` está errada. Escreva os códigos de moeda em maiúsculas, como em `CHF 5`.

Para um número sem símbolo, como `5` em “5 seats”, a resposta não pode acrescentar um símbolo de moeda, percentagem ou grau. Se a unidade estiver por extenso e quiser aceitar o símbolo, inclua a forma correspondente em `accepted`.

Se numa pergunta do tipo `completion` faltar apenas o `5` de `5 percent`, use `"answer": "5", "accepted": ["5%"]` para aceitar tanto `5` como `5%`. Se incluir as duas formas em `accepted`, a importação falha porque são consideradas duplicadas.

Para a correção por IA, limite a pergunta e a explicação a 4.000 unidades de código UTF-16 cada e cada critério a 1.800. A correção usa os critérios e a explicação no idioma apresentado no exercício. O Lingfern ignora as questões que excedem estes limites ou o tamanho máximo do pedido. As respostas enviadas continuam disponíveis para consulta.

Várias aulas podem compartilhar o mesmo `rootId`. O material aparece uma vez na lista, junto com os nomes das aulas correspondentes. A seleção aceita até 32 IDs. O JSON das configurações, incluindo temas e tipos de questão, tem o limite de 6.000 unidades de código UTF-16. Aulas maiores continuam disponíveis na lista de tarefas.

Se a seleção automática não cobrir todos os materiais de uma aula com questões predefinidas e todas as questões atenderem ao filtro, a prática pode usar as questões originais. Acima de 10.000 questões, a seleção é proporcional ao total de cada material e mantém a primeira e a última questão de cada um. As partes de cada questão ficam juntas. A aula importada permanece intacta.

O importador verifica as referências e os arquivos de mídia e marca as aulas importadas como rascunhos. Uma importação bem-sucedida confirma apenas a compatibilidade dos arquivos. Verifique separadamente as permissões de uso das fontes e a adequação pedagógica. Veja a seguir os formatos especiais de corpus e os avisos obrigatórios.

## Baixar leituras e áudios por tema {#reading-and-listening-topic-downloads}

Guarde os comprovantes exigidos pelo [guia do corpus](../../../content/corpus/README.md). Antes de recriar um pacote de referência alterado, inclua na [lista de retenção](../../../content/retained-resource-packs.json) as versões anteriores ainda necessárias para os clientes compatíveis. Use `npm run corpus:rebuild-packs` para recriar e verificar os pacotes com os dados revisados. O comando exclui os arquivos ZIP obsoletos.

Se o conteúdo do ZIP mudar, use uma nova URL. Siga o [guia de publicação](../../../docs/release-runbook.md) para colocar os arquivos e o catálogo correspondente juntos no ambiente de homologação.

### Arquivos de origem dos pacotes temáticos {#reproducing-package-inputs}

Use o [gerador de pacotes de contextos didáticos](../../../scripts/teaching-source-packs.mjs) com `private/corpus/teaching-contexts/inputs.json`. Para [ampliar os temas](../../../scripts/topic-expansion-packs.mjs), guarde as capturas originais, o áudio recuperado, os créditos, os dados de alinhamento e os [comprovantes de revisão](../../../docs/history/README.md) separadamente dos instantâneos do projeto. Confira os dados de entrada com `--check` antes de recriar os pacotes.

Para processar um lote de dados, informe o diretório de exportação verificado do lote e o número de fragmentos mantidos. Compare os bytes resultantes com os registros de verificação disponíveis para o pacote.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Estrutura de um pacote temático {#topic-package-structure}

[Registros de leitura](../../../src/core/corpus.ts) · [Registros de compreensão oral](../../../src/core/spokenCorpus.ts) · [Validação de ZIP](../../../src/data/zip.ts) · [Validação do pacote](../../../src/data/communityPack.ts) · [Catálogo](../../../src/shared/resourceCatalogue.ts)

Para Project Gutenberg, Wikipédia e VOA, confira se os identificadores da fonte e da obra correspondem aos links do original, do download e da licença. Na Wikipédia, confira também a qual artigo pertence a revisão. Os novos exercícios ignoram as entradas inconsistentes dos pacotes instalados. Os exercícios salvos permanecem inalterados.

Mantenha as citações separadas. Use o mesmo identificador de obra nas diferentes gravações de uma mesma obra. Confira separadamente os direitos de uso, a qualidade do áudio e se a fonte dá suporte a cada pergunta. Guarde os relatórios de revisão e mantenha as restrições sobre os materiais afetados. Preserve os ZIPs originais para reinstalar os pacotes após restaurar o perfil.

## Recursos de consulta {#reference-resources}

O [validador de recursos públicos](../../../src/data/resourcePack.ts) aceita o arquivo `lingfern-public-resources` atual para o grupo e a versão indicados no catálogo. Cada ZIP de recursos de consulta pode ter até 2.000 entradas, com tamanho máximo de 20 MiB após a compactação e de 40 MiB após a extração. Conte `manifest.json` como uma entrada e inclua os bytes desse arquivo no total descompactado. Esses limites de ZIP não se aplicam aos grupos disponíveis apenas por download direto. No [catálogo de execução](../../../public/resources/catalogue.json), `downloads.packs` lista os ZIPs disponíveis para download, `offline.groups` lista os arquivos de cada grupo e `sources.packs` lista os pacotes temáticos. Talvez não seja possível instalar pelo catálogo atual um pacote mantido para clientes antigos.

[Downloads e importação de ZIP](../../../README.md#readme-offline) · [Modelos sintáticos](../../../README.md#readme-syntax-tree) · [Reconstrução dos modelos](../../../scripts/tree-neural/README.md) · [Gerador de pacotes](../../../scripts/resource-packs.mjs)
