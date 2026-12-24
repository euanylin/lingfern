---
title: "Wortartbestimmung und Dependenzanalyse mit UDPipe"
description: "Identifiziere die Version des englischen UD-Modells, die Trainingsdaten sowie die Lizenzen für das Modell und die WebAssembly-Laufzeit."
---

`english.udpipe` ist das unveränderte BNOSAC-Englische UD-2.1-Modell `english-ud-2.1-20180111.udpipe` aus [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). Der modellspezifische Lizenzvertrag ist [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Training verwendete [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT)-Annotationen (CC BY-SA 4.0) und [fastText Wikipedia-Wortvektoren](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Weitere Informationen finden Sie im [originalen Trainingsrezept](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

Die beigefügte WebAssembly-Executable ist [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Quellcode und Build](../../../public/tree-parser/README.md).
