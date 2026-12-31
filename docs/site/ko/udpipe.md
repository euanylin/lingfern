---
title: "UDPipe 영어 품사 태깅과 의존 구문 분석"
description: "영어 모델을 사용하는 분석기와 모델 및 실행 엔진의 라이선스를 확인합니다."
---

UDPipe는 단어 경계와 기본형을 찾고 품사를 표시합니다. 단독으로 영어 의존 구문 트리를 생성할 수도 있습니다. AJ-BERT나 두 Stanza 분석기를 사용할 때는 UDPipe를 설치한 상태로 두세요.

`english.udpipe`는 BNOSAC의 원본 영어 모델입니다. 모델과 WebAssembly 엔진에는 각각 별도의 라이선스가 적용됩니다. 아래 해시는 모델 파일의 값입니다.

- [BNOSAC](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) · [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) · [train.R](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)
- [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) · [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)
- [UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) · [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt) · [분석기 선택](../../../public/tree-parser/README.md)

SHA-256 `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`
