---
title: "Objetivos e critérios de avaliação de leitura e escuta"
description: "Relacione cada unidade às habilidades, aos materiais aceitos, às evidências e aos critérios de pontuação. Entenda os limites das estatísticas de cobertura."
---

Execute `node scripts/teaching-coverage.mjs` para listar por nível os 36 grupos de objetivos de leitura e escuta. Nas [evidências de cada célula](../../../docs/teaching-coverage-matrix.json), busque o número da unidade seguido de `-R` ou `-L` para consultar a fonte, as condições de avaliação e os indícios de aplicação a outra obra. Os materiais e totais seguem os dados de entrada do registro.

Os materiais permanecem no inglês original. Nos níveis A1–A2, as instruções acompanham o idioma da interface quando há tradução. Nos níveis B1–C2, ficam em inglês. Os botões de navegação e de ação acompanham o idioma da interface. Essas regras também valem para os exercícios salvos.

A descrição inicial deve permitir que o aprendiz entenda sem depender da língua materna. As tarefas avançadas devem distinguir ressalvas, autoria das afirmações, posição e divergências não resolvidas. Quando existem múltiplas interpretações plausíveis, deve-se estabelecer critérios claros para a avaliação ou permitir uma resposta aberta.

## Das unidades de ensino aos exercícios {#从单元到练习}

Em [Hoje](https://lingfern.com/today), configure a leitura e a escuta separadamente. Você pode escolher vários temas e tipos de questão. Se selecionar manualmente um só trecho, siga a orientação para escolher outro de uma obra diferente ou volte à seleção automática. Dois trechos da mesma obra não demonstram aplicação a uma obra diferente.

Ao verificar as questões, compare-as primeiro com os objetivos e os critérios de avaliação da unidade. Depois, diferencie [prática e teste](../../../docs/README.zh-CN.md#readme-practice). Na prática, você tem acesso a dicas e pode solicitar correção por IA após o envio das respostas. Durante o teste, as dicas e a ajuda da IA ficam indisponíveis. Os números de cobertura refletem as combinações de tarefas e materiais que foram verificadas. Não permitem deduzir o nível do estudante nem o quanto ele aprendeu.

## Materiais e alcance das evidências {#材料与证据边界}

O curso é gratuito e se destina a pessoas a partir dos 16 anos. As doações não afetam o acesso. Cada estudante pode escolher a dificuldade conforme seus objetivos. O peso das atividades registradas não diminui com o tempo. Não há sequências obrigatórias de dias de estudo, classificações nem níveis a desbloquear. Preservar as respostas, tentar novamente offline e sair da atividade tem prioridade sobre animações e elementos decorativos.

As fontes são limitadas e podem se repetir entre objetivos. Trechos, habilidades e janelas diferentes ainda podem remeter à mesma obra. Para verificar a aplicação em outro contexto, use o identificador da obra e o histórico de contato com ela em todos os objetivos. Se faltarem materiais, interrompa a geração e preserve os bloqueios de fontes e as restrições de direitos. A reprodução por software, a decodificação completa e a concordância com o reconhecimento automático de fala (ASR) são verificações distintas.

## Critérios de inclusão de materiais longos {#长材料准入边界}

A tabela abaixo serve como referência para a escolha de materiais. O comprimento não determina sozinho a dificuldade e não é considerado na avaliação. Textos curtos podem ser usados para treinar objetivos avançados, mas a capacidade de compreensão intertextual exige evidências correspondentes.

| Nível-alvo | Número de palavras do texto | Duração da gravação em segundos |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1.200 | 120–360 |
| C2 | 700–1.800 ou vários textos | 180–480 ou múltiplas seções |

A [lista de admissão de gravações longas](../../../content/corpus/long-listening-admission.json) informa as condições de cada trecho. Recortes diferentes da mesma obra contam como uma única fonte. Cada trecho publicado deve preservar os créditos, as notas de alteração, as condições aplicáveis de compartilhamento pela mesma licença e as restrições territoriais.

Os [testes de admissão de gravações longas](../../../tests/spokenLongAdmission.test.ts) verificam a correspondência entre obra, gravação e trecho. A admissão de um texto longo não basta para validar um tipo específico de questão.

## Verificação local {#本地核验}

Instale as dependências conforme o [guia de desenvolvimento](../../../docs/development.md) e execute os comandos na raiz do projeto. A verificação usa os materiais e pacotes do repositório. O relatório registra os hashes das fontes e das entradas do gerador. O script cria o diretório `private/corpus` e preserva os relatórios existentes. Em cada nova execução, escolha outro nome de arquivo usando letras minúsculas de a a z, algarismos e hífens.

| Alcance de validação | Comandos |
| --- | --- |
| Amostragem por nível e habilidade, verificação do comprimento dos materiais, duração, tipos de questões e critérios de avaliação | `node scripts/check-starting-points.mjs` |
| Verificar também se, após instalar todos os pacotes, é possível praticar o mesmo objetivo com outra obra | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Cálculo da cobertura conforme os diferentes históricos de aprendizagem | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

Por padrão, o relatório de amostragem é salvo em `private/corpus/starting-point-verification.json`. Use `--output=private/corpus/starting-point-<name>.json` para escolher outro nome de arquivo. Execute o cálculo de cobertura separadamente e indique um arquivo novo com `--coverage-output`.

No relatório de cobertura, `rows` resume os resultados em condições habituais e `verifiedPairs` lista apenas os pares de exercícios gerados a partir de duas obras diferentes para o mesmo objetivo e cuja pontuação foi verificada.

Sem tema, interesses ou objetivo de revisão definidos, os exercícios de leitura B1–C2 e os de escuta com pacotes de gravações locais priorizam duas obras que o estudante ainda não encontrou. Na leitura, o agrupamento segue o tema associado ao hash da fonte ou, na falta de etiqueta, a série de origem. Na escuta, o hash do pacote instalado identifica o tema no catálogo. Pacotes fora do catálogo participam separadamente do sorteio. Se o material for insuficiente, podem ser usados trechos ainda não praticados de obras conhecidas.

No primeiro sorteio, se também houver outras categorias, cada tema disponível entre viagem, vida cotidiana, idiomas, alimentação, meio ambiente e esporte ganha uma chance extra. Se o número das demais categorias for pelo menos o dobro do número de temas disponíveis entre esses seis, cada tema desse grupo ganha mais uma chance. O segundo trecho vem de outra obra adequada ao mesmo objetivo, sem ponderação por tema. O download automático só ocorre quando falta material local. Nesse download, sem preferências de interesse, todos os temas elegíveis têm a mesma probabilidade. As etiquetas das fontes servem à amostragem e não determinam o tema real de cada trecho.

Se faltar uma segunda obra adequada, nos exercícios automáticos de escuta ou de leitura por tema alguns tipos de questão podem dar lugar a um par de exercícios de preenchimento de lacunas. Em leituras curtas, a prioridade é manter completas as questões de tabela e de associação, respeitando os limites de campos de resposta por texto e por conjunto de exercícios. Após instalar materiais complementares, um exercício recuperado só conta como aplicação entre pacotes após verificar as duas obras, o tipo de questão, a origem da gravação e o resultado gerado para o tipo solicitado. Se o usuário especificar o tipo de questão, não haverá troca automática para preenchimento de lacunas.

## Limites das conclusões {#证据与结论限制}

As contagens, a localização de trechos candidatos e os alinhamentos ASR em cache não substituem a verificação do texto original ou da transcrição exata, da qualidade técnica, dos critérios de pontuação e, quando aplicável, da recuperação offline.

Os resultados das tarefas baseadas em regras mostram apenas o desempenho nos objetivos pedagógicos nas condições da tabela. A estimativa de nível CEFR, as notas de exames, θ, o erro padrão e os efeitos da aprendizagem exigem medições independentes. Inferir proficiência requer também um banco de questões calibrado, respostas representativas, comparação de algoritmos e evidências de validade da interpretação. Consulte a [descrição dos níveis](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), os [descritores](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) e as [evidências de correspondência entre exames e níveis](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr) do Conselho da Europa. Para o escopo e as condições de validação do produto, veja os [limites da validação antes da publicação](../../../docs/release-runbook.md#acceptance-boundaries).
