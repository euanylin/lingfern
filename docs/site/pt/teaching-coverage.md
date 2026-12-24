---
title: "Objetivos e critérios de avaliação de leitura e escuta"
description: "Relacione cada unidade às habilidades, aos materiais aceitos, às evidências e aos critérios de pontuação. Entenda os limites das estatísticas de cobertura."
---

Execute `node scripts/teaching-coverage.mjs` para listar por nível os 36 grupos de objetivos de leitura e escuta. Nas [evidências de cada célula](../../../docs/teaching-coverage-matrix.json), busque o número da unidade seguido de `-R` ou `-L` para consultar a fonte, as condições de avaliação e os indícios de aplicação a outra obra. Os materiais e totais seguem os dados de entrada do registro.

Materiais em inglês mantidos inteiros. A1–A2 indica seguir a linguagem da interface quando houver tradução, B1–C2 indica uso de inglês. Os botões de navegação e operação seguem a linguagem da interface, e os exercícios salvos são exibidos conforme essa regra.

A descrição inicial deve permitir que o aprendiz entenda sem depender da língua materna. As tarefas avançadas devem distinguir limites, pertencimento, posição e divergências não resolvidas. Quando existem múltiplas interpretações plausíveis, deve-se estabelecer critérios claros para a avaliação ou permitir uma resposta aberta.

## Das unidades de ensino aos exercícios {#从单元到练习}

Configure a leitura e a escuta em [Hoje](https://lingfern.com/today). Tópicos e tipos de questões podem ser selecionados múltiplos. Ao escolher manualmente, se apenas uma peça for selecionada, siga a instrução para escolher outra proveniente de obra diferente, ou altere a seleção para escolha automática. Duas passagens extraídas de um mesmo trabalho não podem servir como prova de origem diferente.

Ao verificar as questões, compare com os objetivos do módulo e com as condições de avaliação, e depois distinga [Exercícios e Testes](../../../docs/README.zh-CN.md#readme-practice). Os exercícios oferecem dicas; após a submissão, é possível solicitar correção por IA. Durante os testes, não são fornecidas dicas nem suporte da IA. O número de tarefas cobertas por módulo reflete as combinações de tarefas e materiais verificados, e não pode ser usado para inferir o nível ou o desempenho do aprendiz.

## Materiais e alcance das evidências {#材料与证据边界}

O curso é direcionado a aprendizes com idade igual ou superior a 16, gratuito e o apoio de doações não afeta o uso. Os aprendizes podem escolher níveis de dificuldade conforme seus objetivos. Os registros de atividades não têm decaimento, não há obrigatoriedade de check-in contínuo, ranking ou desbloqueio de níveis. A capacidade de manter respostas, tentar novamente offline e sair é priorizada em relação a efeitos visuais ou elementos decorativos.

Pool de fontes limitado e sobreposição entre objetivos. Fragmentos, habilidades e janelas distintos podem ainda vir do mesmo original. Ao verificar aplicações em novos contextos, siga as identificações do original e os registros de contato entre objetivos. Quando os materiais forem insuficientes, pare de gerar e mantenha o congelamento de fontes e limites de direitos. O software, a decodificação completa e a consistência do reconhecimento de fala descrevem respectivamente a extensão de cada verificação.

## Critérios de inclusão de materiais longos {#长材料准入边界}

A tabela abaixo serve como referência para a escolha de materiais. O comprimento não determina sozinho a dificuldade e não é considerado na avaliação. Textos curtos podem ser usados para treinar objetivos avançados, mas a capacidade de compreensão intertextual exige evidências correspondentes.

| Objetivo | Quantas palavras ler | Segundos de audição |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 ou mais artigos | 180–480 ou múltiplas seções |

[Lista de Acesso para Escuta Longa](../../../content/corpus/long-listening-admission.json) registra as condições de aplicação por fragmento. Cortes diferentes de uma mesma obra só podem ser contados como uma única fonte. Os fragmentos publicados devem manter a autoria, as notas de modificação, os termos de compartilhamento igualmente aplicáveis e as restrições regionais.

[Teste de entrada para audição extensa](../../../tests/spokenLongAdmission.test.ts) cobre o texto original, gravação e correspondência de fragmentos. A aprovação baseada em texto extenso não substitui a evidência específica de cada tipo de questão.

## Verificação local {#本地核验}

Instale as dependências de acordo com o [Guia de Desenvolvimento](../../../docs/development.md), execute no diretório raiz do projeto. Verifique o material e os pacotes de recursos do repositório, registre a origem dos dados e os hashes dos inputs dos geradores. O script criará `private/corpus`, mantendo os relatórios existentes. Ao executar novamente, use um nome de arquivo diferente, com nomes que contenham apenas letras minúsculas, dígitos e hífen.

| Alcance de validação | Comandos |
| --- | --- |
| Amostragem por nível e habilidade, verificação do comprimento dos materiais, duração, tipos de questões e critérios de avaliação | `node scripts/check-starting-points.mjs` |
| Verificação adicional: após a instalação de todos os pacotes de recursos, é possível usar um outro dispositivo original para praticar o mesmo objetivo? | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Estatística do alcance com base nas condições de registro de aprendizagem | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

O relatório de amostragem é padrão `private/corpus/starting-point-verification.json`, pode ser salvo como `--output=private/corpus/starting-point-<name>.json`. A estatística de cobertura é executada separadamente e exige `--coverage-output` para especificar o novo arquivo.

Sem tema, interesses ou objetivo de revisão especificado, B1–C2 prioriza a escuta com pacotes de gravação locais, buscando duas obras inéditas. A leitura é agrupada por temas que correspondem ao hash de origem, e os materiais não marcados são agrupados pela série de origem. A escuta busca temas no diretório com base no hash do pacote instalado; os pacotes fora do diretório participam do processo de seleção. Mesmo com quantidade insuficiente de materiais disponíveis, é possível utilizar fragmentos de obras já conhecidas que ainda não foram explorados.

Ao extrair o primeiro material, as categorias de viagem, vida diária, linguagem, alimentação, ambiente e exercício recebem uma oportunidade adicional de seleção quando forem misturadas com outras categorias. Quando o número de categorias em outras categorias atingir o dobro do número de categorias disponíveis nas seis categorias mencionadas, cada uma recebe uma nova oportunidade. O segundo material será selecionado a partir de outras obras que apoiam o mesmo objetivo de prática, sem ponderação por tema. Baixa automaticamente apenas quando o material local for insuficiente, e as oportunidades para cada tema compatível serão iguais quando não houver preferências de interesse. As etiquetas de origem são usadas apenas para amostragem e não podem ser usadas para determinar o tema real de cada texto selecionado.

Exercícios de ouvir automatizados e exercícios de leitura temáticos podem recorrer a preenchimento em par quando falta a obra original adequada. Para leitura curta, as questões em tabela e correspondência são mantidas prioritariamente dentro dos limites de material e pontos de resposta do conjunto. Após a instalação de materiais complementares, apenas quando confirmado a existência das duas obras originais, dos tipos de questão, da associação com gravações e do resultado gerado para o tipo específico de questão, os exercícios recuperados podem ser incluídos no aplicativo multibanco. Ao especificar o tipo de questão, não deve ser automaticamente convertido para preenchimento.

## Limites das conclusões {#证据与结论限制}

Contagem, localização de candidatos e cache de alinhamento ASR não podem substituir a transcrição exata do texto original, a qualidade técnica, a avaliação pedagógica e a verificação de recuperação offline.

A evidência de tarefas regulares apoia apenas a performance de objetivos pedagógicos sob condições de tabela. A estimativa de habilidades CEFR, notas de exames, θ, erro padrão e eficácia de aprendizagem exigem evidência de medição independente. A inferência de habilidades exige ainda evidência de calibração do banco de questões, dados de resposta representativos, comparação e validade explicativa dos algoritmos. Consulte a [descrição dos níveis](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), os [descritores](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) e as [evidências de correspondência entre exames e níveis](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) do Conselho da Europa. Para o escopo e as condições de validação do produto, veja os [limites da validação antes da publicação](../../../docs/release-runbook.md#acceptance-boundaries).
