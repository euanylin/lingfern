---
title: "Origem das gravações de sons e palavras da tabela IPA"
description: "Encontre a gravação original, o autor e a licença de um som ou palavra e confira a ordem de reprodução quando dois idiomas usam o mesmo símbolo."
---

[Lingfern](https://lingfern.com)

Simple mostra um dos inventários da língua 13. Detalhado compara até duas no mesmo mapa IPA. Remova a última seleção para o mapa de referência IPA. Um anel sólido marca a língua principal e um anel tracejado marca a comparação. Dois anéis significam que o símbolo ocorre em ambas as tabelas. Selecione **Apenas fonemas** para restrição dos anéis de cada língua aos seus fonemas, incluindo fonemas emprestados. Os dois sistemas de escrita chinês compartilham um inventário mandarim.

Selecione um símbolo para ver a função e um exemplo em cada idioma. Escreva os fonemas entre barras / / e os fones entre colchetes [ ]. A visualização simples agrupa os alofones em Fones. O tepe de *butter* no inglês americano ilustra /t/ → [ɾ]. Em espanhol, /ɾ/ e /r/ distinguem *pero* de *perro*. Há seções próprias para sequências sonoras, duração das consoantes e tons. O aplicativo inclui os inventários. Este pacote traz as gravações e os [41 verbetes de inglês americano geral](../../../public/ipa/entries.json). Ambas as visões incluem também [ɾ] e [ʔ], resultando em um total de 43 entradas em inglês.

O [126 mapeamentos de sons](../../../public/ipa/full-sounds.json) utiliza 125 gravações. A maioria ilustra sons do IPA em isolamento. Alguns consoantes incluem um voo portador. As demonstrações [ʜ] e [ʢ] usam realizações epiglóticas trilhadas. Os cinco díptongs ingleses e dois alvos rótipos têm gravações específicas do inglês. O gráfico utiliza /əɹ/ para ambos o [ɝ] acentuado em *bird* e o [ɚ] não acentuado em *father*. Essas entradas compartilham uma demonstração de qualidade vocal. O gráfico também inclui gravações para todas as 542 pares de língua e exemplo distintos e demonstrações para cada entrada nas 13 inventórias. Quando dois idiomas selecionados usam gravações diferentes para um símbolo, selecione o símbolo para ouvir primeiro a língua principal, depois reproduza qualquer uma das gravações nas detalhes. Por exemplo, o mandarim [ɚ] possui sua própria gravação.

## Gravações e créditos {#recordings-and-credits}

Os [créditos de gravação de linguagem](../../../public/ipa/LANGUAGE_SOURCES.json) abrangem as gravações de exemplo adicionais e as demonstrações fonéticas em `languages/`. Cada entrada fornece o idioma ou escopo geral em IPA, o exemplo ou som exato, contribuidor, link de fonte, revisão, licença, SHA-1, da fonte e SHA-256 do MP3, e o processamento. As fontes incluem Wikimedia Commons, Lingua Libre, Shtooka e coleções SWAC, Tofugu e WaniKani, MLCommons, Google FLEURS, Multilingual LibriSpeech, Storybooks Canada e Digital Green. Excerpos curtos podem incluir sons adjacentes necessários para perceber a articulação. Membros do arquivamento, cortes, créditos secundários e uso explícito de sons inteiros são registrados no mesmo arquivo. Os quatro tons mandarim são extratos separados da sílaba *ma*. O som e o exemplo reproduzem o mesmo gravação para cada tono. Créditos de origem e a licença mencionada acompanham cada trecho. Os arquivos MP3 são obras independentes com seus próprios termos.

Os [créditos do exemplo em inglês](../../../public/ipa/SOURCES.json) abrangem todos os exemplos 39 em `audio/`, gravados por Dvortygirl e compartilhados no Wikimedia Commons sob a licença CC BY-SA 3.0. Os [créditos de som](../../../public/ipa/PHONEME_SOURCES.json) identificam o autor, a página de origem, os hashes originais e locais, a licença e os detalhes de conversão para cada arquivo em `phonemes/`. Peter Isotalo, também creditado como Karmosin, fornece gravações 79. Denelson83 fornece 28,, incluindo 27 dos vogais do 28. Preserve a articulação correta e os créditos individuais de origem ao substituir gravações.

O exemplo em inglês original e os gravamentos das tabelas mantêm seus termos de origem sob [CC BY-SA 3.0](../../../public/ipa/CC-BY-SA-3.0.txt), [CC BY-SA 4.0](../../../public/ipa/CC-BY-SA-4.0.txt), CC0 ou domínio público. A classificação da tabela carrega atribuição separada da Associação Internacional de Fonetica.

## Ouvir as gravações {#listening-to-the-recordings}

Os exemplos reproduzem a velocidade gravada. Demonstrações selecionadas usam overlap-add ou interpolação entre ciclos de pitch adjacentes para tornar as transições mais fáceis de ouvir. As demonstrações mandarinas [uə] e [iu] provêm dos mesmos gravações dos exemplos 婚 e 胸. Ouça os exemplos para o tempo natural. Os quatro exemplos de tom mandarim usam os mesmos gráficos de registro.

O processamento varia de acordo com o gravamento. Inclui filtragem de ruídos baixos, redução de ruídos de fundo estáveis, remoção de sons estranhos nos pausas e suavização das fronteiras dos trechos. Margens curtas protegem o início e o fim do reproduzido. Os manifests descrevem as edições e hashes para cada arquivo. Para palavras em inglês, `playback` identifica a cópia do gráfico em `audio/v2/`. Os arquivos originais em `audio/` permanecem disponíveis para atividades de escuta salvas.

Instale ou atualize o pacote de recursos IPA para reproduzir todos os gravamentos offline. O Lingfern fornece o áudio diretamente, sem necessidade de contato com um serviço de áudio externo.
