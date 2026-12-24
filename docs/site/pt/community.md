---
title: "Criação de cursos comunitários em ZIP para uso offline"
description: "Confira as fontes, licenças e atribuições, monte um curso para importação e verifique os textos e as gravações de cada tema sem conexão."
---

## Instalar um arquivo ZIP {#installing-a-zip}

Em [Biblioteca](https://lingfern.com/library), escolha **Importar recurso → Importar ZIP**. Selecione até 100 arquivos de arqueiro de uma vez. O Lingfern verifica a quantidade de arquivos e o limite de 100 MiB por arquivo antes de iniciar. Em seguida, verifica e instala um arquivo de cada vez. Se um arquivo posterior falhar ou você cancelar, as instalações concluídas permanecem disponíveis. Verifique o número de pacotes instalados e tente apenas os pacotes faltantes.

| O que você tem | Onde usá-lo |
| --- | --- |
| Um tópico ou aula de comunidade ZIP | Importe o arquivo original no perfil que utilizará as aulas. Mantenha o ZIP para recuperação. |
| Um ZIP do catálogo de download público atual | Importe-o sem reempacotá-lo. O navegador verifica o arquivado contra o catálogo e verifica os arquivos individuais. Os recursos públicos instalados são compartilhados pelos perfis nesse navegador. |
| Um recurso marcado **Download direto apenas, sem ZIP** | Selecione-o sob **Conteúdo offline** e escolha **Baixar**. Isso inclui AJ-BERT, os dois pacotes Stanza e Hol-CCG. |
| Um perfil, arquivo de escrita ou de acompanhamento | Restaurá-lo em [Backup](../../../README.md#readme-backup), [Escrita](../../../docs/writing.md#storage-and-exchange) ou [o editor complementar](../../../docs/growth.md), respectivamente. |

## Criar um ZIP de uma aula da comunidade {#building-a-community-lesson-zip}

Use o [exemplo de pacote testado](../../../tests/communityPack.test.ts) e o [esquema da lição](../../../src/shared/content.ts). Coloque os arquivos na raiz do arquivo compactado. Use o formato JSON UTF-8, entradas normais armazenadas ou desflated, e não use diretórios para organizar os arquivos. O [validador](../../../src/data/communityPack.ts) aceita até 2,000 entradas e 300 MiB expandidos.

| Arquivo | Conteúdos necessários |
| --- | --- |
| `manifest.json` | `format` é `lingfern-community-content`, `version` é `1` e `language` é `en`. Forneça um `id` de 1–64 letras minúsculas, dígitos e hífens, começando por uma letra ou dígito. Liste o objetivo da aula `levels` e o total `materialCount` ao longo das aulas. Em `files`, mapeie todo caminho diferente para seu `bytes` descomprimido e hexadecimal minúsculo `sha256`. |
| `sources.json` | Lista as fontes 1–100 com IDs únicos. Cada um precisa de `id`, `title`, `author`, `license` e `attribution`. Use HTTPS para um `sourceUrl` opcional. |
| `lessons.json` | Liste até 50 aulas com IDs únicos e no máximo 100 materiais no total. Cada aula precisa ter um `sourceId` válido e cada material precisa ter um `rootId`. Apenas um pacote contendo um corpus de leitura ou fala validado poderá fornecer uma lista de aulas vazia. |
| Entradas opcionais | `dictionary.json` pode conter até 1,000 entradas com um termo, definição, exemplo e ID de fonte. Faça referência a cada arquivo de mídia no conteúdo e verifique seu hash. Utilize caminhos como `media/clip-1.mp3` ou `media/map.png`. |

O importador verifica referências e mídias e marca as aulas importadas como rascunhos. Um importação bem-sucedida estabelece apenas a compatibilidade do arquivo. Verifique separadamente os permissões de origem e a adequação pedagógica. Os formatos especiais de corpus e as notificações necessárias são descritos a seguir.

## Baixar leituras e áudios por tema {#reading-and-listening-topic-downloads}

Mantenha a evidência exigida pelo [guia do corpus](../../../content/corpus/README.md). Antes de reconstruir um pacote de referência alterado, adicione qualquer versão anterior ainda necessária por clientes com suporte à [lista de retenção](../../../content/retained-resource-packs.json). Reconstrua e verifique a partir de entradas revisadas com `npm run corpus:rebuild-packs`. Isso remove arquivos arquivados obsoletos.

Use uma nova URL com versão sempre que os bytes do ZIP mudarem. Siga o [guia de lançamento](../../../docs/release-runbook.md) para estagiar os recursos exatos com seu catálogo.

### Reproduzir os arquivos de entrada do pacote {#reproducing-package-inputs}

Use o [packager de contexto de ensino](../../../scripts/teaching-source-packs.mjs) com `private/corpus/teaching-contexts/inputs.json`. Para [expansão de tema](../../../scripts/topic-expansion-packs.mjs), mantenha as capturas originais, o áudio recuperado, os créditos, a alinhamento e os [comprovantes de revisão](../../../docs/history/README.md) separadamente dos snapshots do projeto. Verifique os inputs com `--check` antes de rebuild.

Para um conjunto de entrada em lote, substitua o diretório de exportação verificado e o número de shards retidos. Verifique os bytes resultantes contra a evidência do pacote disponível.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Estrutura de um pacote temático {#topic-package-structure}

[Leitura de registros](../../../src/core/corpus.ts) · [Escuta de registros](../../../src/core/spokenCorpus.ts) · [Validação de ZIP](../../../src/data/zip.ts) · [Validação do pacote](../../../src/data/communityPack.ts) · [Catálogo](../../../src/shared/resourceCatalogue.ts)

Mantenha as citações distintas e preserve as identidades das obras subjacentes em cada gravação. Direitos autorais, qualidade sonora e suporte a uma pergunta são decisões independentes. Mantenha os relatórios de revisão e os materiais retidos dentro do seu escopo original. Mantenha os ZIPs originais para recuperação após restaurar um perfil de aluno.

## Recursos de consulta {#reference-resources}

O [validador de recursos públicos](../../../src/data/resourcePack.ts) aceita o arquivo atual `lingfern-public-resources` para o grupo e versão listados. Os limites são de 20 MiB para o arquivo compactado e 40 MiB para o arquivo expandido. Consulte o [catálogo de execução](../../../public/resources/catalogue.json) para encontrar os arquivos ZIP disponíveis para download, localizados em `downloads.packs`. As listas de arquivos individuais estão disponíveis em `offline.groups`, e os pacotes relacionados aos tópicos estão localizados em `sources.packs`. Um pacote que ainda seja útil para clientes mais antigos não precisa estar disponível no catálogo atual.

[Downloads e importações ZIP](../../../README.md#readme-offline) · [Modelos de sintaxe](../../../README.md#readme-syntax-tree) · [Recriação de modelo](../../../scripts/tree-neural/README.md) · [Packager](../../../scripts/resource-packs.mjs)
