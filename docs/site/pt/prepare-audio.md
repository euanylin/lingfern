---
title: "Preparação de áudios em inglês no Colab"
description: "Escolha o fluxo de trabalho conforme a origem da gravação, prepare o áudio em um ambiente exclusivo e confira os limites de uso de dados como o FLEURS."
---

Use o CLI do Colab configurado e um runtime proprietário de tarefa. Siga as [restrições do corpus](../../../content/corpus/README.md#review-scope) para entradas públicas, privacidade, hardware e aceitação. O [conteúdo da comunidade](../../../community-content.md) é proprietário do pacote local. Verifique hashes do manifesto e do código ao interpretar registros de preparação.

## Escolher o processo adequado à fonte {#choose-a-source-specific-pipeline}

Leia os manifestos de entrada e os registros de origem. Reuse aquisições que correspondem aos bytes e escopo necessários.

| Alcance | Etapas existentes, em ordem de dependência |
|---|---|
| LibriSpeech teste-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Pares de programa/áudio oficiais corrigidos | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS Inglês | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. A aquisição deixa todos os candidatos mantidos |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Use `--partition train-clean-360` para etapas de escala aplicáveis |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

Mantenha a cópia completa original FLAC, transcrição, metadados, edição e prova de direitos autorais. Decodifique completamente os originais e conserve os scripts com o host oficial fixo, extração, identidade e proteções pré-requisitas de origem.

ASR independente é diagnóstico. Registre a revisão do modelo e os hashes de arquivo, dependências, configurações e dispositivo. Preserve `word_timestamps=True`, VAD desativado e o tamanho do beam 1 no modelo escalonado existente a menos que uma alteração revisada tenha novas evidências de comparação. Reutilizar diagnósticos em cache apenas quando os hashes do modelo, opções e fonte coincidirem. Escolha o hardware com base no desempenho medido.

## Avaliar a adequação do áudio preparado {#qualify-prepared-audio}

Mantenha os candidatos privados e pendentes através da admissão de origem. Registre o trabalho original e o texto exato, isole o texto regional e os direitos de gravação, alinhe transcrição contínua/evidência, decodificação completa, amostra e limites de tempo, margens técnicas e contexto de origem. Mantenha obras fortemente religiosas e contextos não resolvidos como estabelecidos. Verifique separadamente músicas de agência e vozes de terceiros. Preserve transcrições em maiúsculas e vincule o texto exibido aos espaços originais exatos. Evite costuras ou preenchimento.

Verifique ensino e pontuação compatíveis, raízes originais distintas para a mesma operação, e instalação de reprodução offline, busca e salvamento/recuperação de respostas. Registre o dispositivo real e o ambiente de teste. Acordo de ASR, decodificação, licenciamento de conjunto de dados e reprodução abrangem apenas suas próprias áreas. Preserve metadados de audição e retenções de origem. A entrada utiliza a origem, direitos, alinhamento, mídia e verificações pedagógicas listadas aqui.

## Escopo dos dados públicos em inglês do FLEURS {#fleurs-english-public-input-scope}

A [lista de permissão pública](../../../scripts/fleurs-listening-allowlist.json) regula a aquisição. Cada artigo subjacente exige direitos independentes e comprovação de fonte. Conte apenas obras distintas após identificar suas raízes. Mantenha todas as linhas pendentes em espera. [Cartão de fonte](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Envie apenas a lista pública de permissões fixa e os scripts de processamento para o ambiente de execução proprietário da tarefa; execute através do CLI do Colab configurado, sem uso do Drive ou de entradas privadas dos aprendizes:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

Requerir todas as três partições e conservação exata de bytes e hash. Preservar arquivos originais, metadados, resultados completos de decodificação, hashes de arquivos e registros, exclusões, hashes de código e logs de tarefas. O `listening-fleurs-asr-colab.py --stage run --workers 4` autorizado separadamente utiliza diagnósticos com revisão fixa após verificar os arquivos originais e os metadados. O `--stage self-test` analisa as fronteiras locais. Mantenha o modelo, as opções, as dependências, os vinculados de origem, as amostras aquecidas de CPU/GPU, os falhas e os tempos com o registro de execução.

Para diagnóstico de GPU, verifique as bibliotecas CUDA e cuDNN visíveis ao tempo de execução e grave um período de aquecimento usando o modelo exato. [Requisitos de GPU publicados](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autoverificação e registros de execução na nuvem {#self-check-and-cloud-evidence}

Execute `listening-scale-colab.py --stage self-test` na nuvem, onde estão disponíveis as dependências reais de PyAV/moldura completa. Mantenha as fases de aquisição, texto/fonte, reconhecimento de fala (ASR), codificação/desencodificação e semântica/atenção à mídia separadas, cada uma com rotinas de processamento reais e hashes/tempos. Congele o código da fase de congelamento antes do export. Preserve jobs interrompidos e saídas de fase imutáveis com as exclusões aplicadas a cada um.

Use auxiliares de fundo/transferência limitados onde necessário, sem imprimir o estado privado da CLI. Exporte o arquível original completo ou as partes baseadas em hash juntamente com os outputs processados, manifestos, exclusões, páginas de origem/direitos e evidências diagnósticas. `--data-only` é recuperação incompleta de fonte original, não aceitação completa.

## Verificar os arquivos recuperados localmente {#local-retrieval-verification}

Para o arquivo de teste limpo fixo, use Python 3.12+ e o ledger de teste limpo correspondente:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

As exportações de agência exigem sua própria verificação exata de manifesto/membro/fonte/áudio/direitos em relação às saídas do driver da agência; não execute o verificador fixo de teste/limpeza neles nem considere a integridade do arquivo geral como aceitação da fonte.

Para FLEURS completos originais e evidências:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Se o transporte grande-parte do CLI falhar, mantenha as partes verificadas. Recupere os mesmos seis bytes do arquivamento oficial/TSV da lista permitida fixa, verifique os tamanhos exatos na nuvem/oficiais e SHA, e passe `--original-sources <verified-original-directory>` para verificação. Esta é uma recuperação byte-igual da versão original, não um pré-processamento de substituição local de corpus. A verificação analisa todos os membros de evidência, cada arquivo original completo e cada membro de áudio original, contra metadados/diagnósticos literais, preservando raízes não resolvidas e ações de bloqueio. Originais privados e evidências no nuvem precisam ser recuperados separadamente; os instantâneos de projeto os excluem.

Para a exportação da escala:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

Para train-clean-360, pass `--partition train-clean-360` para candidatos, exportar e verificação local. Congelar a aquisição real, texto, ASR e código do candidato, bem como todos os auxiliares antes da exportação, incluindo qualquer fase resumida. Use um destino novo e verifique cada parte, o ZIP reconstruído, cada membro e o digest oficial original. Um arquive oficial byte-igual obtido localmente fornece evidência de origem. Registre o resultado de cada clipe original e mantido fora dos grupos finais de preparação e temas.

Após a recuperação e verificação das saídas necessárias, libere apenas o runtime em estado de inatividade pertencente à tarefa. Registre o estado real do trabalho e liberte o estado. Publique apenas as fontes aprovadas através do procedimento aprovado de embalagem e lançamento.

## Retomar o download e a verificação da origem do FLORES {#download-recovery-and-flores-provenance-continuation}

Preserve partials com hash incorreto e os originais existentes. Verifique os hashes do driver e do decodificador contra seu manifesto de execução.

`listening-fleurs-provenance-colab.py --stage inspect` recupera o arquivamento oficial original do FLORES e a documentação de permissões de commit corrigida, verifica todos os membros do tar e preserva o arquivamento. Inspeccionar o cabeçalho de metadados antes de `--stage map`, que une literalmente `rawTranscription` e mantém as linhas não correspondentes e ambíguas.

## Verificação dos livros originais e da transferência {#original-book-and-transfer-checks}

Execute `python3 scripts/listening-original-text-colab.py --self-test` antes de continuar a preparação do livro interrompido. Mantenha as fontes falhas pendentes. Forneça um checksum verificado para recuperação parcial e um SHA de manifesto registrado independentemente para verificações locais. `--data-only` deixa a verificação dos membros originais pendente.
