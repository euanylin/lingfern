---
title: "UDPipe 영어 품사 태깅과 의존 구문 분석"
description: "영어 UD 모델의 버전과 학습 말뭉치, 파일 검증 방법, 모델과 WebAssembly 실행 환경에 각각 적용되는 라이선스를 확인합니다."
---

`english.udpipe`은 수정되지 않은 BNOSAC 영어 UD 2.1 모델 `english-ud-2.1-20180111.udpipe`이며, [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306)에서 제공됩니다. 이 모델의 특별한 라이센스는 [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt)입니다. SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`

트레이닝에 [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) 애노테이션 (CC BY-SA 4.0) 및 [fastText Wikipedia 단어 벡터](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)을 사용했습니다. [원본 트레이닝 레시피](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)를 참고하세요.

동반된 WebAssembly 실행 파일은 [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [대응 소스 및 빌드](../../../public/tree-parser/README.md).
