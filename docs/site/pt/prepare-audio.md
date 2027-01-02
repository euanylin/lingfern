---
title: "Preparação de áudios em inglês no Colab"
description: "Escolha o fluxo de trabalho conforme a origem da gravação, prepare o áudio em um ambiente exclusivo e confira os limites de uso de dados como o FLEURS."
---

Utilize a CLI do Colab configurada e um ambiente autorizado exclusivo para a tarefa. Respeite as [restrições do corpus](../../../content/corpus/README.md#review-scope) sobre dados públicos, privacidade, equipamento e admissão. Para criar pacotes locais, consulte [Conteúdo da comunidade](../../../community-content.md). Verifique os hashes do manifesto e do código ao consultar os registos de preparação.

## Escolher o processo adequado à fonte {#choose-a-source-specific-pipeline}

Leia os manifestos de entrada e confirme que fontes estão suspensas. Reutilize dados apenas se o conteúdo coincidir byte a byte e o âmbito da recolha for o mesmo.

| Fonte | Ordem de processamento |
|---|---|
| LibriSpeech test-clean e cinco programas da NOAA e da NASA com as respetivas gravações | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Execute as etapas no mesmo espaço de trabalho. A última etapa requer os resultados de ambas as fontes. Guarde o script de alinhamento em `/content/spoken-align.py` e coloque `spoken-listening-clips.mjs` na mesma pasta que `listening-candidates-colab.mjs`. |
| FLEURS Inglês | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Todas as gravações candidatas continuam pendentes após a recolha. |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Passe `--partition train-clean-360` na seleção de candidatos, na exportação e na verificação local. |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

Para `train-clean-100` e `train-clean-360`, coloque `listening-scale-colab.py`, `listening-original-text-colab.py` e `listening-asr-colab.py` no mesmo diretório dos demais scripts da respectiva partição. O reconhecimento automático de fala exige uma GPU compatível com CUDA nas duas partições. O script principal de `train-clean-360` requer uma GPU A100.

Conserve os ficheiros FLAC originais completos, as transcrições, os metadados, a edição e os comprovativos de direitos. Descodifique os originais na íntegra e mantenha os controlos dos scripts sobre o servidor oficial definido, a extração, a identidade dos ficheiros e os requisitos da fonte.

O reconhecimento de fala independente (ASR) serve para diagnóstico. Registe a revisão do modelo, os hashes dos ficheiros, as dependências, as definições e o dispositivo. No processamento em grande escala, mantenha `word_timestamps=True`, a deteção de atividade vocal (VAD) desativada e a largura do feixe em 1. As alterações exigem revisão e novos dados comparativos. Reutilize os diagnósticos em cache apenas se os hashes do modelo, das opções e da fonte coincidirem. Escolha o equipamento com base no débito medido.

## Avaliar a adequação do áudio preparado {#qualify-prepared-audio}

Mantenha as gravações candidatas privadas e pendentes até à admissão da fonte. Registe a obra original e o texto exato. Verifique separadamente os direitos sobre o texto e a gravação em cada região. Documente o alinhamento contínuo da transcrição com os comprovativos, a descodificação integral, os limites em amostras e tempo, as margens técnicas e o contexto. Suspenda o uso de obras de forte teor religioso na íntegra e de materiais com contexto incerto. Verifique separadamente a música dos programas das agências e as vozes de terceiros. Conserve as transcrições originais em maiúsculas e associe o texto apresentado aos excertos exatos do original. Evite emendas e preenchimentos.

Verifique a adequação ao ensino e à avaliação e se os materiais para a mesma atividade têm origem em obras distintas. Após a instalação, teste sem ligação a reprodução, o avanço e o recuo no áudio e a gravação e recuperação das respostas. Registe o dispositivo e o ambiente reais. A concordância com o ASR, a descodificação, a licença do conjunto de dados e a reprodução só comprovam o respetivo aspeto. Conserve os metadados da audição e as suspensões das fontes. A admissão exige a verificação das fontes, direitos, alinhamento, ficheiros multimédia e adequação pedagógica.

## Escopo dos dados públicos em inglês do FLEURS {#fleurs-english-public-input-scope}

A [lista pública de fontes autorizadas](../../../scripts/fleurs-listening-allowlist.json) determina o que pode recolher. Cada artigo requer comprovativos independentes dos direitos e da origem. Identifique os originais antes de contar obras distintas. Mantenha suspensas todas as linhas pendentes. [Ficha da fonte](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Para uma nova tarefa do FLEURS, coloque a lista autorizada, o script de coleta e `listening-scale-colab.py` em `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Execute ali os comandos do FLEURS e mantenha os arquivos intactos. O reconhecimento de fala também requer `listening-asr-colab.py` e uma GPU A100. A exportação requer `listening-scale-export.py`.

Envie para o ambiente da tarefa apenas a lista pública autorizada e os scripts de processamento. Use a CLI do Colab configurada, sem Drive nem dados privados dos alunos.

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

São necessárias as três partições com correspondência exata dos bytes e dos hashes. Conserve os arquivos originais, os metadados, os resultados da descodificação completa, os hashes dos ficheiros e dos registos, as exclusões, os hashes do código e os registos das tarefas. O comando `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` exige autorização separada. Depois de verificar os originais e os metadados, o script faz o diagnóstico com a revisão definida do modelo. A opção `--stage self-test` verifica os limites locais. Registe o modelo, as opções, as dependências, as ligações às fontes, as amostras de CPU e GPU após o aquecimento, as falhas e os tempos.

Para o diagnóstico da GPU, verifique se o ambiente de execução tem acesso às bibliotecas CUDA e cuDNN. Execute e registe um teste de aquecimento com o modelo exato que vai utilizar. [Requisitos de GPU publicados](https://github.com/SYSTRAN/faster-whisper#gpu)

## Autoverificação e registros de execução na nuvem {#self-check-and-cloud-evidence}

Execute `python3 -E listening-scale-colab.py --stage self-test` na nuvem com as dependências de PyAV e dos testes de descodificação de todas as tramas de áudio. Separe a recolha, o texto e a fonte, o ASR, a codificação e a descodificação e as suspensões por problemas semânticos ou multimédia. Registe o caminho, o SHA do código efetivamente usado e a duração de cada fase. Fixe o código de cada fase antes da exportação. Conserve as tarefas interrompidas, os resultados imutáveis e as exclusões aplicadas a cada fase.

Antes de exportar o LibriSpeech, crie `processing-code/phase-code-manifest.json` no diretório da tarefa, `/content/lingfern-listening-scale-20261009` para `train-clean-100` ou `/content/lingfern-listening-diverse-20261011/librispeech-360` para `train-clean-360`. Para cada etapa (`acquire`, `text`, `asr`, `candidates`), crie um objeto JSON com o caminho relativo do script executado em `path`, começando por `processing-code/`, e o hash do arquivo em letras minúsculas em `sha256`.

Se necessário, use processos em segundo plano e ferramentas de transferência com limites, sem mostrar o estado privado da CLI. Exporte o arquivo original completo ou as suas partes com os respetivos hashes, juntamente com resultados, manifestos, exclusões, páginas de origem e direitos e dados de diagnóstico.

Para o FLEURS, execute `python3 -E listening-fleurs-export.py --stage export` no Colab assim que os diagnósticos das três partições estiverem prontos.

## Verificar os arquivos recuperados localmente {#local-retrieval-verification}

Substitua os caminhos de exemplo por caminhos privados e escolha novos nomes para as saídas. Atribua a `FLEURS_MANIFEST_SHA256` e `SCALE_MANIFEST_SHA256` os hashes dos manifestos registrados separadamente no Colab para cada exportação.

Para test-clean, use o arquivo conjunto e o registo de controlo correspondente. Inclua um único registo de ASR por candidato não excluído e uma ficha para cada um dos cinco programas da NOAA e da NASA. Guarde os scripts de compreensão oral na mesma pasta. O Python tem de suportar `hashlib.file_digest` e `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

Para uma exportação separada de dados da NOAA ou da NASA, compare o manifesto, cada ficheiro do arquivo, as fontes, o áudio e os direitos com os resultados dos scripts da agência. Não use o verificador de test-clean nestas exportações. A integridade do arquivo por si só não permite admitir a fonte.

Verifique os originais completos do FLEURS e os comprovativos com estes comandos.

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

Se a CLI falhar ao transferir partes grandes, guarde as partes verificadas. Obtenha os mesmos seis ficheiros oficiais (arquivos e TSV) da lista autorizada. Confirme que os tamanhos e hashes SHA coincidem exatamente com as cópias na nuvem e passe `--original-sources private/fleurs-originals` ao comando de verificação. Recupere originais idênticos byte a byte sem pré-processar localmente um corpus de substituição. A verificação compara todos os comprovativos, cada original completo e cada gravação original com os metadados e diagnósticos exatos. Conserve os registos das fontes por esclarecer e mantenha as suspensões. Os originais privados e os comprovativos da nuvem exigem recuperação separada porque os instantâneos do projeto não os incluem.

Use estes comandos para verificar a exportação em lote.

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

Em `--stage check`, `--data-only` permite continuar se não indicar o arquivo original e o manifesto não listar partes exportadas do original. Para verificar as partes do original exportadas com `--source-parts`, omita `--original-archive` e o respetivo caminho. Se indicar um arquivo, o programa ignora essas partes. Se `completeSourceArchivePending` for `true` em `scale-local-verification.json`, verifique o arquivo original e o respetivo conteúdo antes da admissão.

Para train-clean-360, passe `--partition train-clean-360` na seleção de candidatos, na exportação e na verificação local. Antes de exportar, fixe o código usado para recolha, texto, ASR e seleção e todos os scripts auxiliares, incluindo as fases retomadas. Use um destino novo e verifique cada parte, o ZIP reconstruído, cada ficheiro e o hash oficial do original. Um arquivo oficial obtido localmente e idêntico byte a byte comprova a origem. Registe o resultado de cada original e exclua os excertos suspensos da preparação final e dos grupos temáticos.

Depois de obter e verificar os resultados, liberte apenas o ambiente exclusivo da tarefa quando estiver inativo. Registe o estado real da tarefa e se o ambiente foi libertado. Publique as fontes admitidas apenas pelo procedimento aprovado de criação e publicação de pacotes.

## Retomar o download e a verificação da origem do FLORES {#download-recovery-and-flores-provenance-continuation}

Guarde as transferências parciais com hash incorreto e os originais existentes. Compare os hashes do script de controlo e do descodificador com o manifesto de execução.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` obtém o arquivo oficial de FLORES e a documentação dos direitos do commit indicado, verifica todas as entradas do tar e guarda o arquivo. Verifique o cabeçalho dos metadados antes de `--stage map`. Esta etapa junta as linhas pelo valor exato de `rawTranscription` e guarda as linhas sem correspondência ou com várias correspondências.

## Verificação dos livros originais e da transferência {#original-book-and-transfer-checks}

Execute `python3 -E scripts/listening-original-text-colab.py --self-test` antes de retomar a preparação interrompida de um livro. Mantenha pendentes as fontes cujo processamento falhou. Forneça uma soma de verificação validada para a recuperação parcial e o SHA do manifesto registado separadamente para as verificações locais do lote.
